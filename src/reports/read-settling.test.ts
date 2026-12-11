import { describe, expect, it } from "vitest";
import type { RowOf } from "../sync/copy";
import { readSettling } from "./read-settling";

type Ledger = RowOf<"ledger_accounts">;

describe("settling a shared space", () => {
  it("is between its members and contributors, at their target shares", () => {
    const [family] = readSettling(rows({ postings: [] }));

    expect(family?.shares).toEqual([
      { who: { id: "ana", name: "Ana", kind: "user" }, weight: 2 },
      { who: { id: "grandma", name: "Grandma", kind: "contributor" }, weight: 1 },
    ]);
  });

  it("counts what each account holds, but for those kept out of settling", () => {
    const [family] = readSettling(
      rows({
        postings: [
          posting(joint, 500),
          posting(joint, -200),
          posting(reserve, 3000),
          posting(groceries, 200),
          posting(empty, 100),
          posting(empty, -100),
        ],
      }),
    );

    expect(family?.balances).toEqual([{ currency: "USD", amount: 300 }]);
  });

  it("leaves private spaces out", () => {
    expect(readSettling(rows({ postings: [] })).map(({ spaceId }) => spaceId)).toEqual(["family"]);
  });
});

const ledger = (id: string, kind: Ledger["kind"], overrides: Partial<Ledger> = {}): Ledger => ({
  id,
  space_id: "family",
  kind,
  name: id,
  currency: kind === "account" ? "USD" : null,
  icon: null,
  color: null,
  parent_id: null,
  built_in: null,
  position: 0,
  archived: false,
  target_share: null,
  kept_out_of_settling: false,
  created_at: "2026-01-01T00:00:00+00:00",
  came_with_space: false,
  version: 1,
  ...overrides,
});
const joint = ledger("joint", "account");
const reserve = ledger("reserve", "account", { kept_out_of_settling: true });
const empty = ledger("empty", "account");
const groceries = ledger("groceries", "expense");
const grandma = ledger("grandma", "contributor", { name: "Grandma", target_share: 1 });

function rows({ postings }: { postings: RowOf<"postings">[] }) {
  return {
    spaces: keyed([space("family", null), space("ana-private", "ana")]),
    profiles: keyed([profile("ana", "Ana")]),
    space_members: keyed([
      { id: "m1", space_id: "family", user_id: "ana", target_share: 2, ...stamped },
      { id: "m2", space_id: "ana-private", user_id: "ana", target_share: 1, ...stamped },
    ]),
    ledger_accounts: keyed([joint, reserve, empty, groceries, grandma]),
    postings: keyed(postings),
  };
}

const stamped = { created_at: "2026-01-01T00:00:00+00:00", version: 1 };

function space(id: string, private_owner: string | null): RowOf<"spaces"> {
  return { id, name: null, private_owner, ...stamped };
}

function profile(id: string, display_name: string): RowOf<"profiles"> {
  return {
    id,
    display_name,
    display_currency: "USD",
    language: null,
    number_format: null,
    date_format: null,
    upcoming_days: 7,
    ...stamped,
  };
}

let postingCount = 0;
function posting({ id }: Ledger, amount: number): RowOf<"postings"> {
  return {
    id: `p${postingCount++}`,
    transaction_id: "t",
    ledger_account_id: id,
    amount,
    currency: "USD",
    version: 1,
  };
}

function keyed<Row extends { id: string }>(items: Row[]): ReadonlyMap<string, Row> {
  return new Map(items.map((item) => [JSON.stringify([item.id]), item]));
}
