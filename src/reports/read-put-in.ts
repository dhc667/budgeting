import { keyOfId, type RowOf, type Rows } from "../sync/copy";
import { postingsByLedgerAccount } from "../sync/lookups";

type PutInRows = Pick<
  Rows,
  "spaces" | "profiles" | "ledger_accounts" | "postings" | "transactions"
>;

// What each person put into a shared space on a day, in one currency: what users moved over from
// their private space, and what contributors chipped in or paid for. What they took back out is
// below zero. Gifts count for no one, nor does money coming from anywhere else.
export function readPutIn(rows: PutInRows): PutIn[] {
  const postingsOn = postingsByLedgerAccount(rows.postings);
  const putIn = new Map<string, PutIn>();

  for (const ledger of rows.ledger_accounts.values()) {
    if (!isShared(ledger.space_id, rows)) continue;
    for (const posting of postingsOn.get(ledger.id) ?? []) {
      const transaction = rows.transactions.get(keyOfId(posting.transaction_id));
      if (!transaction || transaction.gift) continue;
      const credited = creditedFor(ledger, transaction, rows);
      if (credited === null) continue;
      const key = JSON.stringify([
        ledger.space_id,
        credited.who.id,
        transaction.date,
        posting.currency,
      ]);
      const entry = putIn.get(key) ?? {
        spaceId: ledger.space_id,
        who: credited.who,
        day: transaction.date,
        currency: posting.currency,
        amount: 0,
      };
      entry.amount += credited.sign * posting.amount;
      putIn.set(key, entry);
    }
  }
  return [...putIn.values()];
}

function isShared(spaceId: string, { spaces }: Pick<Rows, "spaces">): boolean {
  const space = spaces.get(keyOfId(spaceId));
  return space !== undefined && space.private_owner === null;
}

// Money reaching a shared account from a private space is its owner's; a contributor's ledger runs
// the other way, below zero for what they put in.
function creditedFor(
  ledger: RowOf<"ledger_accounts">,
  transaction: RowOf<"transactions">,
  { profiles }: Pick<Rows, "profiles">,
): { who: Person; sign: 1 | -1 } | null {
  switch (ledger.kind) {
    case "account": {
      if (transaction.private_owner === null) return null;
      const profile = profiles.get(keyOfId(transaction.private_owner));
      if (!profile) return null;
      return { who: { id: profile.id, name: profile.display_name, kind: "user" }, sign: 1 };
    }
    case "contributor":
      return { who: { id: ledger.id, name: ledger.name ?? "", kind: "contributor" }, sign: -1 };
    case "expense":
    case "income":
    case "opening_balance":
    case "counterparty":
      return null;
  }
}

export type PutIn = {
  spaceId: string;
  who: Person;
  day: string;
  currency: string;
  amount: number;
};

export type Person = { id: string; name: string; kind: "user" | "contributor" };
