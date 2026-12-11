import i18next from "i18next";
import { beforeAll, describe, expect, it } from "vitest";
import { resources } from "../i18n/resources";
import type { Json } from "../supabase/database.types";
import { describeRecurringChange } from "../recurring/recurring-activity";
import type { Phrasing } from "../spaces/activity";
import { describeTransactionChange } from "../transactions/transaction-activity";
import type { Activity } from "./activity";

let phrasing: Phrasing;

beforeAll(async () => {
  const i18n = i18next.createInstance();
  await i18n.init({ lng: "en", resources, interpolation: { escapeValue: false } });
  phrasing = {
    users: [],
    categories: [],
    t: i18n.t,
    money: (amount, currency) => `${amount} ${currency}`,
    day: (day) => day,
  };
});

describe("describing a gift change in a transaction's history", () => {
  const transaction = (gift?: boolean): Json => ({
    type: "expense",
    date: "2026-01-01",
    title: "Lunch",
    note: null,
    ...(gift === undefined ? {} : { gift }),
    postings: [
      { account_kind: "account", account_name: "Cash", currency: "BRL", amount: -1000 },
      { account_kind: "expense", account_name: "Food", currency: "BRL", amount: 1000 },
    ],
  });

  it("says it was marked as a gift when Gift is ticked", () => {
    expect(describe_(transaction(false), transaction(true))).toEqual([
      "Ana marked “Lunch” as a gift",
    ]);
  });

  it("says it was unmarked when Gift is unticked", () => {
    expect(describe_(transaction(true), transaction(false))).toEqual([
      "Ana unmarked “Lunch” as a gift",
    ]);
  });

  it("describes nothing when an old snapshot without gift meets a new one where it is false", () => {
    expect(describe_(transaction(), transaction(false))).toEqual([]);
  });

  function describe_(old: Json, now: Json): string[] {
    return describeTransactionChange(update("transactions", old, now), "Ana", phrasing);
  }
});

describe("describing a gift change in a recurring transaction's history", () => {
  const recurring = (gift?: boolean): Json => ({
    title: "Rent",
    category_id: null,
    starts_on: "2026-01-01",
    every: 1,
    unit: "month",
    ends_on: null,
    times: null,
    done: 0,
    paused: false,
    ...(gift === undefined ? {} : { gift }),
  });

  it("says it was marked as a gift when Gift is ticked", () => {
    expect(describe_(recurring(false), recurring(true))).toEqual(["Ana marked “Rent” as a gift"]);
  });

  it("says it was unmarked when Gift is unticked", () => {
    expect(describe_(recurring(true), recurring(false))).toEqual(["Ana unmarked “Rent” as a gift"]);
  });

  it("describes nothing when an old snapshot without gift meets a new one where it is false", () => {
    expect(describe_(recurring(), recurring(false))).toEqual([]);
  });

  function describe_(old: Json, now: Json): string[] {
    return describeRecurringChange(update("recurring_transactions", old, now), "Ana", phrasing);
  }
});

function update(table_name: Activity["table_name"], old: Json, now: Json): Activity {
  return {
    id: 1,
    table_name,
    row_id: "x",
    action: "update",
    changed_by: null,
    changed_at: "2026-01-01T00:00:00+00:00",
    old,
    new: now,
  };
}
