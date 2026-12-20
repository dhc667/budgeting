import { describe, expect, it } from "vitest";
import type { RowOf } from "../sync/copy";
import { readPutIn } from "./read-put-in";

type Ledger = RowOf<"ledger_accounts">;
type Posting = RowOf<"postings">;

describe("who put in what", () => {
  it("credits a transfer from someone's private space to them, and one back out against them", () => {
    const putIn = readPutIn(
      rows({
        txs: [
          tx("in", { private_owner: "ana" }),
          tx("out", { private_owner: "ana", date: "2026-01-02" }),
        ],
        postings: [...move("in", anaCash, joint, 500), ...move("out", joint, anaCash, 200)],
      }),
    );

    expect(putIn).toEqual([
      { spaceId: "family", who: ana, day: "2026-01-01", currency: "USD", amount: 500 },
      { spaceId: "family", who: ana, day: "2026-01-02", currency: "USD", amount: -200 },
    ]);
  });

  it("credits what a contributor chipped in and paid for, less what they were given back", () => {
    const putIn = readPutIn(
      rows({
        txs: [
          tx("chipped"),
          tx("paid", { date: "2026-01-02" }),
          tx("back", { date: "2026-01-03" }),
        ],
        postings: [
          ...move("chipped", grandma, joint, 300),
          ...move("paid", grandma, groceries, 80),
          ...move("back", joint, grandma, 50),
        ],
      }),
    );

    expect(putIn.map(({ who, amount }) => [who, amount])).toEqual([
      [grandmaPerson, 300],
      [grandmaPerson, 80],
      [grandmaPerson, -50],
    ]);
  });

  it("counts money given back from an account kept out of settling against the contributor", () => {
    const putIn = readPutIn(
      rows({
        txs: [tx("back")],
        postings: move("back", reserve, grandma, 50),
      }),
    );

    expect(putIn.map(({ who, amount }) => [who, amount])).toEqual([[grandmaPerson, -50]]);
  });

  it("credits no one for a gift", () => {
    const putIn = readPutIn(
      rows({
        txs: [tx("given", { private_owner: "ana", gift: true }), tx("chipped", { gift: true })],
        postings: [...move("given", anaCash, joint, 500), ...move("chipped", grandma, joint, 300)],
      }),
    );

    expect(putIn).toEqual([]);
  });

  it("credits no one for income, spending or a transfer from another shared space", () => {
    const putIn = readPutIn(
      rows({
        txs: [tx("salary"), tx("lunch"), tx("moved")],
        postings: [
          ...move("salary", wages, joint, 1000),
          ...move("lunch", joint, groceries, 20),
          ...move("moved", tripFund, joint, 100),
        ],
      }),
    );

    expect(putIn).toEqual([]);
  });

  it("leaves private spaces out, whoever's", () => {
    const putIn = readPutIn(
      rows({
        txs: [tx("in", { private_owner: "ana" })],
        postings: move("in", anaCash, joint, 500),
      }),
    );

    expect(putIn.map(({ spaceId }) => spaceId)).toEqual(["family"]);
  });
});

const ana = { id: "ana", name: "Ana", kind: "user" };
const grandmaPerson = { id: "grandma", name: "Grandma", kind: "contributor" };

const ledger = (
  id: string,
  kind: Ledger["kind"],
  space_id: string,
  overrides: Partial<Ledger> = {},
): Ledger => ({
  id,
  space_id,
  kind,
  name: id,
  currency: kind === "account" ? "USD" : null,
  icon: null,
  color: null,
  parent_id: null,
  built_in: null,
  position: 0,
  archived: false,
  created_at: "2026-01-01T00:00:00+00:00",
  target_share: kind === "contributor" ? 1 : null,
  kept_out_of_settling: false,
  came_with_space: false,
  version: 1,
  ...overrides,
});
const anaCash = ledger("ana-cash", "account", "ana-private");
const joint = ledger("joint", "account", "family");
const reserve = ledger("reserve", "account", "family", { kept_out_of_settling: true });
const tripFund = ledger("trip-fund", "account", "trip");
const groceries = ledger("groceries", "expense", "family");
const wages = ledger("wages", "income", "family");
const grandma = ledger("grandma", "contributor", "family", { name: "Grandma", color: "blue" });

const spaces: RowOf<"spaces">[] = [
  space("ana-private", { name: null, private_owner: "ana" }),
  space("family", { name: "Family" }),
  space("trip", { name: "Trip" }),
];

function space(id: string, overrides: Partial<RowOf<"spaces">>): RowOf<"spaces"> {
  return {
    id,
    name: null,
    private_owner: null,
    created_at: "2026-01-01T00:00:00+00:00",
    version: 1,
    ...overrides,
  };
}

const profiles: RowOf<"profiles">[] = [
  {
    id: "ana",
    display_name: "Ana",
    display_currency: "USD",
    language: null,
    number_format: null,
    date_format: null,
    upcoming_days: 7,
    created_at: "2026-01-01T00:00:00+00:00",
    version: 1,
  },
];

function rows({ txs, postings }: { txs: RowOf<"transactions">[]; postings: Posting[] }) {
  return {
    spaces: keyed(spaces),
    profiles: keyed(profiles),
    ledger_accounts: keyed([anaCash, joint, reserve, tripFund, groceries, wages, grandma]),
    transactions: keyed(txs),
    postings: keyed(postings),
  };
}

function tx(id: string, overrides: Partial<RowOf<"transactions">> = {}): RowOf<"transactions"> {
  return {
    id,
    date: "2026-01-01",
    title: null,
    note: null,
    created_at: "2026-01-01T00:00:00+00:00",
    created_by: "ana",
    gift: false,
    private_owner: null,
    version: 1,
    ...overrides,
  };
}

let postingCount = 0;
function move(transaction_id: string, from: Ledger, to: Ledger, amount: number): Posting[] {
  return [from, to].map((side, index) => ({
    id: `p${postingCount++}`,
    transaction_id,
    ledger_account_id: side.id,
    amount: index === 0 ? -amount : amount,
    currency: "USD",
    version: 1,
  }));
}

function keyed<Row extends { id: string }>(items: Row[]): ReadonlyMap<string, Row> {
  return new Map(items.map((item) => [JSON.stringify([item.id]), item]));
}
