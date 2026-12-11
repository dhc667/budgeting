-- The transaction types 0044 adds can't be read until the migration's transaction commits, so they
-- are compared as text here (see 0045).
create or replace function public.stamp_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.transactions
  set
    version = public.current_version(),
    private_owner = (
      select spaces.private_owner
      from public.postings
      join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
      join public.spaces on spaces.id = ledger_accounts.space_id
      where postings.transaction_id = transactions.id and spaces.private_owner is not null
      limit 1
    )
  where id in (old.transaction_id, new.transaction_id);
  return null;
end;
$$;
--> statement-breakpoint
update public.transactions
set private_owner = touched.private_owner
from (
  select distinct on (postings.transaction_id) postings.transaction_id, spaces.private_owner
  from public.postings
  join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
  join public.spaces on spaces.id = ledger_accounts.space_id
  where spaces.private_owner is not null
) as touched
where transactions.id = touched.transaction_id;
--> statement-breakpoint
create function public.check_gift(
  transaction_type public.transaction_type, gift boolean, account uuid, to_account uuid
)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not gift then
    return;
  end if;
  if transaction_type::text in ('chipped_in', 'paid_by') then
    return;
  end if;
  if transaction_type::text <> 'transfer' or not exists (
    select 1
    from public.ledger_accounts from_account
    join public.spaces from_space on from_space.id = from_account.space_id
    join public.ledger_accounts into_account on into_account.id = check_gift.to_account
    join public.spaces into_space on into_space.id = into_account.space_id
    where from_account.id = check_gift.account
      and from_space.private_owner is not null
      and into_space.private_owner is null
  ) then
    raise exception 'only money put in can be a gift';
  end if;
end;
$$;
--> statement-breakpoint
drop function public.add_transaction(
  uuid, public.transaction_type, date, text, text, uuid, bigint, uuid, uuid, bigint, uuid, text, uuid, text
);
--> statement-breakpoint
drop function public.update_transaction(
  uuid, public.transaction_type, date, text, text, uuid, bigint, uuid, uuid, bigint, uuid, text, uuid, text
);
--> statement-breakpoint
create function public.add_transaction(
  transaction_id uuid,
  transaction_type public.transaction_type,
  transaction_date date,
  title text,
  note text,
  account uuid,
  amount bigint,
  category uuid,
  to_account uuid,
  to_amount bigint,
  counterparty uuid default null,
  debt_currency text default null,
  contributor uuid default null,
  paid_in text default null,
  gift boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  added uuid;
begin
  if auth.uid() is null then
    raise exception 'only a signed-in user can add transactions';
  end if;
  perform public.check_transaction_date(transaction_date);
  perform public.check_gift(transaction_type, gift, account, to_account);
  if exists (
    select 1 from public.activity
    where table_name = 'transactions' and row_id = add_transaction.transaction_id
  ) then
    return;
  end if;

  insert into public.transactions (id, date, title, note, created_by, gift)
  values (
    transaction_id,
    transaction_date,
    nullif(trim(title), ''),
    nullif(trim(note), ''),
    auth.uid(),
    add_transaction.gift
  )
  on conflict (id) do nothing
  returning id into added;

  if added is null then
    return;
  end if;
  perform public.write_postings(
    added,
    transaction_type,
    account,
    amount,
    case when public.uses_counterparty(transaction_type) then counterparty else category end,
    to_account,
    to_amount,
    '{}',
    debt_currency,
    contributor,
    paid_in
  );
  perform public.log_transaction_changes(added, 'insert', '{}', public.snapshots_by_space(added));
end;
$$;
--> statement-breakpoint
create function public.update_transaction(
  transaction_id uuid,
  transaction_type public.transaction_type,
  transaction_date date,
  title text,
  note text,
  account uuid,
  amount bigint,
  category uuid,
  to_account uuid,
  to_amount bigint,
  counterparty uuid default null,
  debt_currency text default null,
  contributor uuid default null,
  paid_in text default null,
  gift boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  transaction uuid := transaction_id;
  before jsonb;
  used_before uuid[];
begin
  perform public.check_transaction_date(transaction_date);
  perform public.check_gift(transaction_type, gift, account, to_account);
  perform public.lock_changeable_transaction(transaction);
  before := public.snapshots_by_space(transaction);

  select array_agg(ledger_account_id) into used_before
  from public.postings
  where postings.transaction_id = transaction;

  update public.transactions
  set
    date = transaction_date,
    title = nullif(trim(update_transaction.title), ''),
    note = nullif(trim(update_transaction.note), ''),
    gift = update_transaction.gift
  where id = transaction;
  delete from public.postings where postings.transaction_id = transaction;
  perform public.write_postings(
    transaction,
    transaction_type,
    account,
    amount,
    case when public.uses_counterparty(transaction_type) then counterparty else category end,
    to_account,
    to_amount,
    used_before,
    debt_currency,
    contributor,
    paid_in
  );
  perform public.log_transaction_changes(
    transaction, 'update', before, public.snapshots_by_space(transaction)
  );
end;
$$;
--> statement-breakpoint
grant execute on function
  public.add_transaction(uuid, public.transaction_type, date, text, text, uuid, bigint, uuid, uuid, bigint, uuid, text, uuid, text, boolean),
  public.update_transaction(uuid, public.transaction_type, date, text, text, uuid, bigint, uuid, uuid, bigint, uuid, text, uuid, text, boolean)
to authenticated;
--> statement-breakpoint
-- Snapshots taken before gifts existed have none.
create or replace function public.restore_transaction(transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  transaction uuid := transaction_id;
  deletion public.activity[];
  deleted jsonb;
  restored uuid;
begin
  select array_agg(entry order by entry.id) into deletion
  from public.activity as entry
  where entry.table_name = 'transactions'
    and entry.row_id = transaction
    and entry.action = 'delete'
    and entry.changed_at = (
      select max(changed_at) from public.activity
      where table_name = 'transactions' and row_id = transaction and action = 'delete'
    );

  if deletion is null
    or not exists (select 1 from unnest(deletion) as side where public.is_space_member(side.space_id))
  then
    raise exception 'no such deleted transaction in your spaces';
  end if;
  if exists (
    select 1
    from unnest(deletion) as side, jsonb_array_elements(side.old->'postings') as posting
    where posting->>'account_kind' = 'opening_balance'
  ) then
    raise exception 'an opening balance comes back by setting it on its account';
  end if;
  if exists (select 1 from unnest(deletion) as side where not public.is_space_member(side.space_id)) then
    raise exception 'only a member of both spaces can restore a transfer between them'
      using detail = 'other_space';
  end if;
  -- Deleting a space takes its activity along, and the accounts that held its side of the transfer.
  if cardinality(deletion) = 1 and (deletion[1]).old ? 'other_space' then
    raise exception 'an account it used was deleted' using detail = 'account_deleted';
  end if;

  deleted := (deletion[1]).old;
  insert into public.transactions (id, date, title, note, created_by, created_at, gift)
  values (
    transaction,
    (deleted->>'date')::date,
    deleted->>'title',
    deleted->>'note',
    (deleted->>'created_by')::uuid,
    (deleted->>'created_at')::timestamptz,
    coalesce((deleted->>'gift')::boolean, false)
  )
  on conflict (id) do nothing
  returning id into restored;

  if restored is null then
    raise exception 'that transaction exists already' using detail = 'exists';
  end if;
  insert into public.postings (id, transaction_id, ledger_account_id, currency, amount)
  select
    (posting->>'id')::uuid,
    transaction,
    public.restored_ledger_account(posting),
    posting->>'currency',
    (posting->>'amount')::bigint
  from unnest(deletion) as side, jsonb_array_elements(side.old->'postings') as posting;

  perform public.log_transaction_changes(
    transaction, 'restore', '{}', public.snapshots_by_space(transaction)
  );
end;
$$;
--> statement-breakpoint
create or replace view public.transaction_details with (security_invoker = true) as
select
  transactions.id,
  transactions.date,
  transactions.title,
  transactions.note,
  transactions.created_by,
  transactions.created_at,
  public.transaction_type(transactions.id) as type,
  not public.can_change_transaction(transactions.id) as one_sided,
  sent.ledger_account_id as from_account_id,
  -sent.amount as from_amount,
  sent.currency as from_currency,
  received.ledger_account_id as to_account_id,
  received.amount as to_amount,
  received.currency as to_currency,
  category.ledger_account_id as category_id,
  array(
    select distinct ledger_accounts.space_id
    from public.postings
    join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
    where postings.transaction_id = transactions.id
  ) as space_ids,
  extensions.unaccent(concat_ws(E'\n', transactions.title, transactions.note)) as search_text,
  counterparty.ledger_account_id as counterparty_id,
  abs(counterparty.amount) as debt_amount,
  counterparty.currency as debt_currency,
  contributor.ledger_account_id as contributor_id,
  abs(contributor.amount) as contributor_amount,
  contributor.currency as contributor_currency,
  transactions.gift
from public.transactions
left join lateral (
  select postings.ledger_account_id, postings.amount, postings.currency
  from public.postings
  join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
  where postings.transaction_id = transactions.id
    and ledger_accounts.kind = 'account'
    and postings.amount < 0
  limit 1
) as sent on true
left join lateral (
  select postings.ledger_account_id, postings.amount, postings.currency
  from public.postings
  join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
  where postings.transaction_id = transactions.id
    and ledger_accounts.kind = 'account'
    and postings.amount > 0
  limit 1
) as received on true
left join lateral (
  select postings.ledger_account_id
  from public.postings
  join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
  where postings.transaction_id = transactions.id and ledger_accounts.kind in ('expense', 'income')
  limit 1
) as category on true
left join lateral (
  select postings.ledger_account_id, postings.amount, postings.currency
  from public.postings
  join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
  where postings.transaction_id = transactions.id and ledger_accounts.kind::text = 'counterparty'
  limit 1
) as counterparty on true
left join lateral (
  select postings.ledger_account_id, postings.amount, postings.currency
  from public.postings
  join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
  where postings.transaction_id = transactions.id and ledger_accounts.kind::text = 'contributor'
  limit 1
) as contributor on true
-- Not is_opening_balance(): a function Postgres can't inline would run for every transaction read,
-- where this looks the opening balances up once.
where transactions.id not in (
  select postings.transaction_id
  from public.postings
  join public.ledger_accounts on ledger_accounts.id = postings.ledger_account_id
  where ledger_accounts.kind = 'opening_balance'
);
--> statement-breakpoint
drop function public.create_recurring_transaction(
  public.transaction_type, text, text, uuid, bigint, uuid, uuid, bigint, date, integer, public.repeat_unit, date, integer, boolean
);
--> statement-breakpoint
drop function public.update_recurring_transaction(
  uuid, integer, public.transaction_type, text, text, uuid, bigint, uuid, uuid, bigint, date, integer, public.repeat_unit, date, integer, boolean
);
--> statement-breakpoint
create function public.create_recurring_transaction(
  transaction_type public.transaction_type,
  title text,
  note text,
  account uuid,
  amount bigint,
  category uuid,
  to_account uuid,
  to_amount bigint,
  starts_on date,
  every integer,
  unit public.repeat_unit,
  ends_on date,
  times integer,
  record_first boolean,
  gift boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_transfer boolean := transaction_type = 'transfer';
  created uuid;
begin
  if auth.uid() is null then
    raise exception 'only a signed-in user can add recurring transactions';
  end if;
  perform public.check_gift(transaction_type, gift, account, to_account);
  if record_first then
    perform public.add_transaction(
      gen_random_uuid(), transaction_type, starts_on, title, note, account, amount, category,
      to_account, to_amount, gift => create_recurring_transaction.gift
    );
  else
    perform from public.transaction_sides(
      transaction_type, account, amount, category, to_account, to_amount, '{}'
    );
  end if;

  insert into public.recurring_transactions (
    space_id, type, title, note, account_id, amount, category_id, to_account_id, to_amount,
    starts_on, every, unit, ends_on, times, done, created_by, gift
  )
  values (
    (select space_id from public.ledger_accounts where id = account),
    transaction_type,
    nullif(trim(title), ''),
    nullif(trim(note), ''),
    account,
    amount,
    case when is_transfer then null else category end,
    case when is_transfer then to_account end,
    case when is_transfer then to_amount end,
    starts_on,
    every,
    unit,
    ends_on,
    times,
    case when record_first then 1 else 0 end,
    auth.uid(),
    create_recurring_transaction.gift
  )
  returning id into created;
  return created;
end;
$$;
--> statement-breakpoint
create function public.update_recurring_transaction(
  recurring_transaction_id uuid,
  seen_done integer,
  transaction_type public.transaction_type,
  title text,
  note text,
  account uuid,
  amount bigint,
  category uuid,
  to_account uuid,
  to_amount bigint,
  starts_on date,
  every integer,
  unit public.repeat_unit,
  ends_on date,
  times integer,
  restart boolean,
  gift boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rule public.recurring_transactions := public.lock_upcoming(recurring_transaction_id, seen_done);
  is_transfer boolean := transaction_type = 'transfer';
begin
  perform public.check_gift(transaction_type, gift, account, to_account);
  perform from public.transaction_sides(
    transaction_type, account, amount, category, to_account, to_amount, '{}'
  );

  update public.recurring_transactions
  set
    space_id = (select space_id from public.ledger_accounts where id = account),
    type = transaction_type,
    title = nullif(trim(update_recurring_transaction.title), ''),
    note = nullif(trim(update_recurring_transaction.note), ''),
    account_id = account,
    amount = update_recurring_transaction.amount,
    category_id = case when is_transfer then null else category end,
    to_account_id = case when is_transfer then to_account end,
    to_amount = case when is_transfer then update_recurring_transaction.to_amount end,
    starts_on = update_recurring_transaction.starts_on,
    every = update_recurring_transaction.every,
    unit = update_recurring_transaction.unit,
    ends_on = update_recurring_transaction.ends_on,
    times = update_recurring_transaction.times,
    gift = update_recurring_transaction.gift,
    done = case when restart then 0 else done end
  where id = rule.id;
end;
$$;
--> statement-breakpoint
create or replace function public.record_recurring_transaction(
  recurring_transaction_id uuid,
  occurrence integer,
  transaction_date date,
  amount bigint,
  to_amount bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rule public.recurring_transactions := public.lock_due(recurring_transaction_id, occurrence);
  recorded uuid := gen_random_uuid();
begin
  perform public.add_transaction(
    recorded, rule.type, transaction_date, rule.title, rule.note, rule.account_id, amount,
    rule.category_id, rule.to_account_id, to_amount, gift => rule.gift
  );
  perform public.move_on(rule, jsonb_build_object('recorded', recorded));
end;
$$;
--> statement-breakpoint
grant execute on function
  public.create_recurring_transaction(public.transaction_type, text, text, uuid, bigint, uuid, uuid, bigint, date, integer, public.repeat_unit, date, integer, boolean, boolean),
  public.update_recurring_transaction(uuid, integer, public.transaction_type, text, text, uuid, bigint, uuid, uuid, bigint, date, integer, public.repeat_unit, date, integer, boolean, boolean)
to authenticated;
