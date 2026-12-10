# A contributor is a ledger account that net worth leaves out

Some family members share a space's money without using the app. We store each contributor as a ledger account of its own kind in a shared space (ADR 0002): money chipped in moves from it into an account, money given back moves from an account into it, and something they paid for moves from it straight into an expense category. Its balance is what they have put in, net, per currency; nothing reads it as owed, and net worth, which sums only accounts, never sees it.

## Considered options

- **A counterparty**: the same shape, but its balance is a debt, so net worth after debts would count everything a contributor ever put in as owed back to them.
- **Income for money chipped in, and their own account in the space for what they pay**: chipping in would count as income in reports, and the account would need a balance nobody knows, which net worth would then count.
- **What a contributor paid passing through an account**, as a forgiven debt does (ADR 0014): no account was involved, yet the expense would show in that account's transactions and the user would have to pick one.

## Consequences

- What a contributor paid has no account, so a budget limited to some accounts counts it only if it names the contributor too: a budget's account choice also offers the space's contributors. It has no account currency either: the user picks the currency it was paid in.
- Money chipped in and given back are not income or expenses: they move net worth without showing in income and spending reports, as money received and given do.
- A contributor with transactions can't be deleted, since they'd be left with one side.
- Contributors exist only in shared spaces: a private space's money is its owner's alone.
- Recurring transactions don't chip in, pay or give back yet.
