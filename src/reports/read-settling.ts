import type { RowOf, Rows } from "../sync/copy";
import { readTargetShares, type TargetShare } from "../spaces/target-shares";
import { postingsByLedgerAccount } from "../sync/lookups";

type SettlingRows = Pick<
  Rows,
  "spaces" | "profiles" | "space_members" | "ledger_accounts" | "postings"
>;

// For each shared space, who its money is split between and at what weights, and what its
// accounts hold today, but for those kept out of settling.
export function readSettling(rows: SettlingRows): Settling[] {
  const postingsOn = postingsByLedgerAccount(rows.postings);
  return [...rows.spaces.values()]
    .filter(({ private_owner }) => private_owner === null)
    .map(({ id }) => ({
      spaceId: id,
      shares: readTargetShares(rows, id),
      balances: balancesOf(id, rows, postingsOn),
    }));
}

function balancesOf(
  spaceId: string,
  { ledger_accounts }: Pick<Rows, "ledger_accounts">,
  postingsOn: ReadonlyMap<string, readonly RowOf<"postings">[]>,
): Balance[] {
  return [...ledger_accounts.values()].flatMap((ledger) => {
    if (ledger.space_id !== spaceId || ledger.kind !== "account") return [];
    if (ledger.kept_out_of_settling || ledger.currency === null) return [];
    const amount = (postingsOn.get(ledger.id) ?? []).reduce((sum, { amount }) => sum + amount, 0);
    return amount === 0 ? [] : [{ currency: ledger.currency, amount }];
  });
}

export type Settling = { spaceId: string; shares: TargetShare[]; balances: Balance[] };

type Balance = { currency: string; amount: number };
