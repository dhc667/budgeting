# The instance stamps whose private space a transaction touched

"Who put in what" credits a member with every transfer from their private space into a shared one, and debits them for every transfer back out. A member of the shared space syncs only that space's postings (ADR 0012), so their device sees one side of such a transfer and can't tell whose private space the other side is in. The trigger that already stamps a transaction's version when its postings change also writes `transactions.private_owner`: the owner of the private space one of its postings is in, or null. Everyone who can see the transaction syncs that column with it.

## Considered options

- **Work it out on the device**, as ADR 0012 does for everything else it reads: the device lacks the private side's posting.
- **Sync the private side's posting to the shared space's members**: it would reveal the private account and its balance changes, not just whose space the money came from.
- **Ask the user who put the money in**: the ledger already knows, and the user could get it wrong.

## Consequences

- Who a transfer came from is visible to every member of the shared space. The family agreed to that (#84).
- A transaction touches at most one private space, since a private space has one owner and a transfer has two sides. Should a transfer ever join two private spaces, only one owner would be recorded.
- Gifts are checked in the instance too, from the same accounts: a gift transfer must go from a private space to a shared one, since money taken out of a shared space is never a gift.
