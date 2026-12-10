import type { Color } from "../colors/colors";
import { keyOfId, type Rows } from "../sync/copy";
import { postingsByLedgerAccount } from "../sync/lookups";
import { type ContributorTotals, totalsOf } from "./contributor-totals";

export function readContributors({
  ledger_accounts,
  postings,
}: Pick<Rows, "ledger_accounts" | "postings">): Contributor[] {
  const postingsOf = postingsByLedgerAccount(postings);
  const paidFor = transactionsWithCategories(ledger_accounts, postings);
  return [...ledger_accounts.values()]
    .flatMap(({ id, space_id, kind, name, color, created_at }) => {
      if (kind !== "contributor" || name === null || color === null) return [];
      const own = postingsOf.get(id) ?? [];
      return [
        {
          id,
          space_id,
          name,
          color,
          created_at,
          totals: totalsOf(own, paidFor),
          has_transactions: own.length > 0,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function transactionsWithCategories(
  ledgers: Rows["ledger_accounts"],
  postings: Rows["postings"],
): Set<string> {
  const ids = new Set<string>();
  for (const posting of postings.values()) {
    if (ledgers.get(keyOfId(posting.ledger_account_id))?.kind === "expense") {
      ids.add(posting.transaction_id);
    }
  }
  return ids;
}

export type Contributor = {
  id: string;
  space_id: string;
  name: string;
  color: Color;
  created_at: string;
  totals: ContributorTotals[];
  has_transactions: boolean;
};

export type { ContributorTotals };
