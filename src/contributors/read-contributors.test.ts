import { describe, expect, it } from "vitest";
import type { RowOf } from "../sync/copy";
import { readContributors } from "./read-contributors";

type Ledger = RowOf<"ledger_accounts">;
type Posting = RowOf<"postings">;

describe("reading contributors", () => {
  it("adds up what each chipped in and paid, less what was given back, per currency", () => {
    const [contributor] = readContributors(
      rows(
        [mom, cash, pesos, groceries],
        [
          ...moved("rent share", mom, cash, 30_000),
          ...moved("market", mom, groceries, 4_500),
          ...moved("change", cash, mom, 1_000),
          ...moved("pesos", mom, pesos, 20_000, "CUP"),
        ],
      ),
    );

    expect(contributor).toMatchObject({
      name: "Mom",
      has_transactions: true,
      totals: [
        { currency: "CUP", chippedIn: 20_000, paid: 0, givenBack: 0, putIn: 20_000 },
        { currency: "USD", chippedIn: 30_000, paid: 4_500, givenBack: 1_000, putIn: 33_500 },
      ],
    });
  });

  it("has nothing put in before any money moves", () => {
    const [contributor] = readContributors(rows([mom], []));

    expect(contributor).toMatchObject({ totals: [], has_transactions: false });
  });

  it("lists only contributors, by name", () => {
    const aunt: Ledger = { ...mom, id: "aunt", name: "Aunt Rosa" };
    const charlie: Ledger = { ...mom, id: "charlie", kind: "counterparty", name: "Charlie" };

    expect(readContributors(rows([mom, cash, aunt, charlie], [])).map(({ name }) => name)).toEqual([
      "Aunt Rosa",
      "Mom",
    ]);
  });
});

const cash: Ledger = {
  id: "cash",
  space_id: "space-1",
  kind: "account",
  name: "Cash",
  currency: "USD",
  color: "blue",
  icon: null,
  parent_id: null,
  built_in: null,
  position: 0,
  archived: false,
  created_at: "2026-01-01T00:00:00+00:00",
  target_share: null,
  kept_out_of_settling: false,
  came_with_space: false,
  version: 1,
};
const pesos: Ledger = { ...cash, id: "pesos", name: "Pesos", currency: "CUP" };
const groceries: Ledger = {
  ...cash,
  id: "groceries",
  kind: "expense",
  name: "Groceries",
  currency: null,
  icon: "shopping-cart",
};
const mom: Ledger = { ...cash, id: "mom", kind: "contributor", name: "Mom", currency: null };

function rows(ledgers: Ledger[], postings: Posting[]) {
  return { ledger_accounts: byId(ledgers), postings: byId(postings) };
}

// Money moving out of `from` into `to`.
function moved(
  transaction: string,
  from: Ledger,
  to: Ledger,
  amount: number,
  currency = "USD",
): Posting[] {
  return [
    {
      id: `${transaction}-${from.id}-out`,
      transaction_id: transaction,
      ledger_account_id: from.id,
      amount: -amount,
      currency,
      version: 1,
    },
    {
      id: `${transaction}-${to.id}-in`,
      transaction_id: transaction,
      ledger_account_id: to.id,
      amount,
      currency,
      version: 1,
    },
  ];
}

function byId<Row extends { id: string }>(items: Row[]): Map<string, Row> {
  return new Map(items.map((item) => [JSON.stringify([item.id]), item]));
}
