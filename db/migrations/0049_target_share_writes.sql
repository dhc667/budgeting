-- Someone new starts at the average share, so that they carry an even part, as everyone does in a
-- space where nobody changed a share. Their own space's first member starts at 1.
create function public.average_target_share(space uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(coalesce(round(avg(share)), 1), 1)::integer
  from (
    select target_share as share from public.space_members where space_id = space
    union all
    select target_share from public.ledger_accounts
    where space_id = space and kind = 'contributor'
  ) as shares;
$$;
--> statement-breakpoint
create function public.start_at_average_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.target_share := public.average_target_share(new.space_id);
  return new;
end;
$$;
--> statement-breakpoint
create trigger start_at_average_share
before insert on public.space_members
for each row execute function public.start_at_average_share();
--> statement-breakpoint
create or replace function public.create_contributor(
  space uuid,
  contributor_name text,
  contributor_color public.color,
  contributor_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  contributor uuid := coalesce(contributor_id, gen_random_uuid());
begin
  if not public.is_space_member(space) then
    raise exception 'only a member of a space can add contributors to it';
  end if;
  if exists (select 1 from public.spaces where id = space and private_owner is not null) then
    raise exception 'only a shared space has contributors';
  end if;

  insert into public.ledger_accounts (id, space_id, kind, name, color, target_share)
  values (
    contributor,
    space,
    'contributor',
    trim(contributor_name),
    contributor_color,
    public.average_target_share(space)
  )
  on conflict (id) do nothing;
  return contributor;
end;
$$;
--> statement-breakpoint
-- Members and contributors live in different tables, and a space's shares are saved together.
create function public.set_target_shares(space uuid, people uuid[], shares integer[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_space_member(space) then
    raise exception 'only a member of a space can set its target shares';
  end if;
  if cardinality(people) <> cardinality(shares) then
    raise exception 'every person needs one share';
  end if;
  if exists (
    select 1 from unnest(people) as person
    where not exists (
        select 1 from public.space_members where space_id = space and user_id = person
      )
      and not exists (
        select 1 from public.ledger_accounts
        where space_id = space and kind = 'contributor' and id = person
      )
  ) then
    raise exception 'no such member or contributor in this space';
  end if;

  update public.space_members
  set target_share = given.share
  from unnest(people, shares) as given(person, share)
  where space_id = space and user_id = given.person and target_share <> given.share;

  update public.ledger_accounts
  set target_share = given.share
  from unnest(people, shares) as given(person, share)
  where space_id = space and kind = 'contributor' and id = given.person
    and target_share <> given.share;
end;
$$;
--> statement-breakpoint
grant execute on function public.set_target_shares(uuid, uuid[], integer[]) to authenticated;
--> statement-breakpoint
create or replace view public.accounts with (security_invoker = true) as
select
  id,
  space_id,
  name,
  currency,
  color,
  position,
  archived,
  created_at,
  coalesce(
    (select sum(amount) from public.postings where ledger_account_id = ledger_accounts.id),
    0
  )::bigint as balance,
  coalesce(
    (
      select amount from public.postings
      where transaction_id = public.opening_balance_transaction(ledger_accounts.id)
        and ledger_account_id = ledger_accounts.id
    ),
    0
  ) as opening_balance,
  (
    select date from public.transactions
    where id = public.opening_balance_transaction(ledger_accounts.id)
  ) as opening_date,
  exists (
    select 1 from public.postings
    where ledger_account_id = ledger_accounts.id and not public.is_opening_balance(transaction_id)
  ) as has_transactions,
  kept_out_of_settling
from public.ledger_accounts
where kind = 'account';
--> statement-breakpoint
grant update (kept_out_of_settling) on public.ledger_accounts, public.accounts to authenticated;
