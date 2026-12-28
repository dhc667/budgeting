-- Under Row Level Security, Postgres 17.12 (CVE-2026-116327) no longer uses an index for a condition
-- that passes a value from an outer row to a function which isn't leakproof. Each
-- opening_balance_transaction call therefore sits in a select of its own: without it, every account
-- scans every transaction.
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
      where transaction_id = (select public.opening_balance_transaction(ledger_accounts.id))
        and ledger_account_id = ledger_accounts.id
    ),
    0
  ) as opening_balance,
  (
    select date from public.transactions
    where id = (select public.opening_balance_transaction(ledger_accounts.id))
  ) as opening_date,
  exists (
    select 1 from public.postings
    where ledger_account_id = ledger_accounts.id and not public.is_opening_balance(transaction_id)
  ) as has_transactions,
  kept_out_of_settling
from public.ledger_accounts
where kind = 'account';
