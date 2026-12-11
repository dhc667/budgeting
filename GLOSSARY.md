# Budgeting

A family budgeting app: each family tracks its accounts, income and expenses, in several currencies, with joint accounts shared between family members.

## Language

### People and access

**Instance**:
One family's deployment of the backend. Everyone in an instance can see each other.
_Avoid_: server, database, tenant

**Instance owner**:
The person who set up the instance and holds its credentials; the only one who can reset passwords.
_Avoid_: admin

**User**:
A person who can sign in to an instance. A user who has changed anything in a space can't be deleted.
_Avoid_: account, member (when meaning a login)

**Profile**:
A user's name and display currency, visible to everyone in the instance, plus their language and how numbers and dates look. Each of those three can be left on Automatic, which follows the device. It also holds how many days ahead the dashboard shows upcoming transactions, 7 unless they choose otherwise.

**Invite code**:
A one-time, expiring code that lets one person sign up as a user. Any user can issue one, delivered as a QR code or a link that carries it.
_Avoid_: token

**Space**:
A group of users who share accounts, categories and budgets. Every member of a space has the same rights.
_Avoid_: household, group, workspace

**Private space**:
The space every user gets at signup, always named Private. Its owner is its only member, forever: it can't be shared, renamed or deleted.

**Shared space**:
A space any user can create and add other users of the instance to; they're members at once. No two shared spaces in the instance share a name, regardless of case or spacing, and none takes the private space's name in any of the app's languages. Its last member can't leave, and it can be deleted only while it holds no transactions other than opening balances.

**Member**:
A user who belongs to a space.

**Space picker**:
The spaces whose data the app shows: all of a user's spaces unless they narrow it. It changes what the user sees, never what they can record into.
_Avoid_: space switcher, current space

### Money

**Account**:
A place where money is held, in a single currency, belonging to one space for good. No two accounts in a space share a name, regardless of case or spacing, archived ones included.
_Avoid_: wallet

**Archived account**:
An account hidden from lists and pickers but kept with its full history, and still counted in net worth. It takes no new transactions, though the ones it has can still be edited. Accounts that have transactions other than their opening balance are archived, never deleted.

**Shared account**:
An account in a space with more than one member; a joint pot that every member can see and use. It is not a record of who owes whom.
_Avoid_: split, shared expense

**Category**:
A classification of income or expense, belonging to one space. Each category is either an expense category or an income category; that decides where it appears, not which way money can move through it. Categories nest one level: a parent category may have subcategories, and a parent includes its subcategories wherever it is used. Two categories of the same kind in a space share a name only if they have different parents, regardless of case or spacing: Food/Luxury and Fun/Luxury can both exist. A category's name can't contain a slash. A subcategory always has its parent's kind, so moving it under a parent of the other kind, or changing its parent's kind, changes its own. Deleting a category moves its transactions to another category of the same kind in the same space. Every new space starts with a set of categories its members can change, named in the language the app was showing its creator; after that they are plain names that don't follow anyone's language. Every space also has two built-in categories, Debts forgiven and Debts forgiven to you, which only forgiven debts go into: they are always named in the reader's language, keep their kind, have no subcategories, and can't be deleted.

**Opening balance**:
The transaction that records the money an account already held when it was added to the app. It is not income.

**Transaction**:
A single financial event: an expense, a refund, an income, a transfer, money given or received, a forgiven debt, or money chipped in, paid or given back by a contributor. It happens on a day, never a future one, and may have a title saying what it was for and a note.
_Avoid_: entry, record

**Expense**:
A transaction that moves money out of an account into an expense category, or one a contributor paid.

**Refund**:
An expense in reverse: money coming back from an expense category into an account. It lowers that category's spending instead of counting as income.

**Income**:
A transaction that moves money from a category into an account.

**Receipt**:
A store's record of a purchase, listing what was bought and how it was paid. Each thing bought becomes an expense of its own.

**Receipt adjustment**:
The one transaction that squares a batch of receipts with the money that really moved, netting their discounts and any change that differed from what was due. It is income when they came out in the buyer's favour, and an expense otherwise.

**Transfer**:
A transaction that moves money between two accounts, possibly in different currencies and different spaces. Only someone who belongs to both spaces can change, delete or restore a transfer between them; anyone else sees just their side, coming from or going to another space, and whose private space that is, if it is one.

**Counterparty**:
Anyone outside the family that money is lent to or borrowed from: a person, a company, anything. It belongs to one space, and what it owes is its debt. No two counterparties in a space share a name, regardless of case or spacing.
_Avoid_: contact, debtor, creditor, lender

**Debt**:
What a counterparty and a space owe each other in one currency: everything given to it minus everything received from it. Above zero, the counterparty owes the space; below zero, the space owes the counterparty; at zero, it is settled. A counterparty has one debt per currency money has moved in, never one per loan.
_Avoid_: loan, IOU, credit

**Money given**:
A transaction that moves money out of an account to a counterparty in the same space, whether lending it or paying back what the space owes. What left the account and what it added to the debt may be in different currencies, each with its own amount.

**Money received**:
A transaction that moves money from a counterparty into an account in the same space, whether borrowing it or being paid back. What reached the account and what it took off the debt may be in different currencies, each with its own amount.

**Forgiven debt**:
A transaction that settles some or all of a debt without money moving, never more than is owed. When the space forgives a counterparty, the amount counts as spending from one of its accounts, in Debts forgiven; when a counterparty forgives the space, it counts as income to one, in Debts forgiven to you. The account's balance doesn't change. Forgiving a debt across several accounts is one forgiven debt per account.
_Avoid_: write-off, cancelled debt

**Contributor**:
Someone who shares in a shared space's money without using the app: a name, not a user. Only what reaches or leaves the space is recorded, never what they hold or spend on their own, and nothing they put in is owed back. No two contributors in a space share a name, regardless of case or spacing.
_Avoid_: guest, non-user, member (for them)

**Chipped in**:
A transaction that moves money from a contributor into an account in their space. It is neither income nor borrowed.
_Avoid_: deposit, contribution

**Paid by a contributor**:
An expense a contributor paid for themselves, straight into an expense category of their space, without passing through an account. It counts in the space's spending and in the budgets that cover every account or name the contributor.

**Given back**:
A transaction that moves money out of an account to a contributor in its space. It is neither an expense nor a loan.
_Avoid_: refund, withdrawal

**Put in**:
What someone moved into a shared space over a period, net of what they took back out: a user, through transfers from and to their private space; a contributor, through what they chipped in and paid for, less what they were given back. Income reaching the space, transfers from other shared spaces and gifts count as no one's.
_Avoid_: contribution, share, balance

**Gift**:
Money put into a shared space that funds it without counting as anyone's: a transfer from a private space, money chipped in, or an expense paid by a contributor, always as a whole transaction. Nothing taken back out is a gift.

**Target share**:
The part of a shared space's money a member or contributor should carry, as a whole-number weight against the others' in the space: 60 and 40 split it 60/40. The space's first members start at 1, and whoever joins later at the average of everyone's, so a space splits evenly until someone changes a share.
_Avoid_: percentage, quota

**Settle**:
To bring what each person put in over a period to their target share. Putting in or taking out, everyone moves money until the accounts are empty, but for those kept out of settling. Only putting in, nobody takes money out, and the total grows to the least at which nobody is above their share. Settling is worked out, never recorded: the transactions that do it are put in like any others.
_Avoid_: balance, even out

**Kept out of settling**:
An account in a shared space whose balance settling leaves as it is, such as a reserve.

**Unsynced transaction**:
A transaction recorded on a device without a connection that the instance hasn't accepted yet. It counts in that device's balances and can be changed or discarded until it is sent. One the instance refuses stays unsynced, with the reason, until it is fixed or discarded.
_Avoid_: pending, queued, offline transaction

**Display currency**:
A user's chosen currency for viewing totals across accounts in different currencies.
_Avoid_: base currency, home currency

**Exchange rate**:
How many units of a currency one US dollar buys, stored for each day it was published and shared by the whole instance. A date's rate is the latest one on or before it, so weekends and holidays have none of their own. A currency's latest rate is stale when it is more than 7 days older than the newest rate of any currency; a stale rate is still used, but is shown with its date. A display currency must have a rate that isn't stale. The instance owner can load a currency's rates by hand, and the app then never saves any for it.

**Net worth**:
The sum of the balances of every account in the spaces a user belongs to, in their display currency. A shared account counts in full for each of its members. Net worth after debts adds what counterparties in those spaces owe and takes off what the spaces owe them. Contributors never count in it: what they chip in raises it, what they pay for leaves it as it was, and what is given back to them lowers it.

### Planning

**Budget**:
A spending limit for one space, in one currency, covering chosen expense categories and accounts or contributors, or every one in its space, including those added later. It runs between two dates, or repeats every so many days, weeks, months or years from a day it chooses. It tracks net spending: what went into its categories minus refunds. A transaction can be left out of any budget it would count in.

**Budget period**:
One stretch of a budget: the whole of one between two dates, or one repetition of a repeating one. Every period has the budget's limit, plus any carry-over; changing the limit changes it for past periods too.

**Carry-over**:
Adjusting a budget period's limit by how the one before ended, carry-over included, so that it keeps adding up. Each budget enables it separately for unspent money (raising the next limit) and for overspending (lowering it, below zero if need be).
_Avoid_: rollover

**Daily allowance**:
What can be spent on each day left of the current budget period, today included, to end it having spent exactly its limit.
_Avoid_: daily budget

**Recurring transaction**:
A rule that produces an upcoming transaction on a schedule.
_Avoid_: subscription, repeating transaction

**Upcoming transaction**:
A transaction a recurring transaction has produced but no member has recorded or skipped yet. It does not affect balances until it is recorded, as a transaction of its own.
_Avoid_: pending, scheduled

### Oversight

**Activity**:
A space's record of every change made to its data: who made it, when, and what it was before. A deleted transaction can be restored from it, unless an account it used is gone or now holds another currency; if its category was deleted since, it goes where that category's transactions went. The categories a space starts with aren't in it, and deleting a category is a single change that says where its transactions went, not one per transaction moved.
_Avoid_: audit log, history
