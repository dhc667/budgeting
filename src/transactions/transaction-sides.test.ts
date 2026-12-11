import { describe, expect, it } from "vitest";
import type { Account } from "../accounts/account-queries";
import type { Contributor } from "../contributors/read-contributors";
import { pickedSides, resolveSides, type SidesInput } from "./transaction-sides";

describe("resolving the sides of a transaction", () => {
  it("is an expense from the account, which may also be paid for by a contributor", () => {
    const sides = resolve({ tab: "expense", fromId: "bank" });

    expect(sides.type).toBe("expense");
    expect(sides.account?.id).toBe("bank");
    expect(sides.contributor).toBeUndefined();
    expect(sides.fromContributors).toEqual([mom, dad]);
  });

  it("is paid by the contributor when one is picked, with no account", () => {
    const sides = resolve({ tab: "expense", fromId: "mom" });

    expect(sides.type).toBe("paid_by");
    expect(sides.contributor?.id).toBe("mom");
    expect(sides.account).toBeUndefined();
  });

  it("offers no contributor for a refund, and falls back to an account if one was picked", () => {
    const sides = resolve({ tab: "expense", refund: true, fromId: "mom" });

    expect(sides.type).toBe("refund");
    expect(sides.fromContributors).toEqual([]);
    expect(sides.account?.id).toBe("bank");
  });

  it("is a transfer between two accounts, offering the other accounts and contributors of the space", () => {
    const sides = resolve({ tab: "transfer", fromId: "bank", toId: "cash" });

    expect(sides.type).toBe("transfer");
    expect(sides.account?.id).toBe("bank");
    expect(sides.toAccount?.id).toBe("cash");
    expect(sides.toAccounts.map(({ id }) => id)).toEqual(["cash", "other-bank"]);
    expect(sides.toContributors).toEqual([mom]);
  });

  it("is money chipped in when the contributor is the source, limited to their space's accounts", () => {
    const sides = resolve({ tab: "transfer", fromId: "mom", toId: "cash" });

    expect(sides.type).toBe("chipped_in");
    expect(sides.contributor?.id).toBe("mom");
    expect(sides.account?.id).toBe("cash");
    expect(sides.toAccounts.map(({ id }) => id)).toEqual(["bank", "cash"]);
    expect(sides.toContributors).toEqual([]);
  });

  it("is money given back when the contributor is the destination, and offers no contributor as source", () => {
    const sides = resolve({ tab: "transfer", fromId: "bank", toId: "mom" });

    expect(sides.type).toBe("given_back");
    expect(sides.account?.id).toBe("bank");
    expect(sides.contributor?.id).toBe("mom");
    expect(sides.fromContributors).toEqual([]);
  });

  it("offers no contributor on either side of a repeating transaction", () => {
    const sides = resolve({ tab: "transfer", isRule: true, fromId: "mom", toId: "cash" });

    expect(sides.type).toBe("transfer");
    expect(sides.fromContributors).toEqual([]);
    expect(sides.toContributors).toEqual([]);
    expect(sides.account?.id).toBe("bank");
  });
});

describe("what the pickers hold for a draft", () => {
  const draft = { accountId: "bank", toAccountId: null, contributorId: null };

  it("puts a contributor who paid in From, and nothing in To", () => {
    expect(pickedSides({ ...draft, type: "paid_by", accountId: "", contributorId: "mom" })).toEqual(
      {
        from: "mom",
        to: "",
      },
    );
  });

  it("puts money chipped in from the contributor to the account", () => {
    expect(pickedSides({ ...draft, type: "chipped_in", contributorId: "mom" })).toEqual({
      from: "mom",
      to: "bank",
    });
  });

  it("puts money given back from the account to the contributor", () => {
    expect(pickedSides({ ...draft, type: "given_back", contributorId: "mom" })).toEqual({
      from: "bank",
      to: "mom",
    });
  });

  it("puts a transfer from one account to the other", () => {
    expect(pickedSides({ ...draft, type: "transfer", toAccountId: "cash" })).toEqual({
      from: "bank",
      to: "cash",
    });
  });
});

function resolve(overrides: Partial<SidesInput>) {
  return resolveSides({
    tab: "expense",
    refund: false,
    debt: "given",
    isRule: false,
    fromId: undefined,
    toId: "",
    accounts: [bank, cash, otherBank],
    contributors: [mom, dad],
    ...overrides,
  });
}

const bank = account("bank", "home");
const cash = account("cash", "home");
const otherBank = account("other-bank", "work");

const mom = contributor("mom", "home");
const dad = contributor("dad", "work");

function account(id: string, spaceId: string): Account {
  return {
    id,
    space_id: spaceId,
    name: id,
    currency: "USD",
    color: "slate",
    archived: false,
    kept_out_of_settling: false,
    balance: 0,
    created_at: "2026-01-01T00:00:00Z",
    has_transactions: false,
    opening_balance: 0,
    opening_date: "2026-01-01",
    position: 0,
  };
}

function contributor(id: string, spaceId: string): Contributor {
  return {
    id,
    space_id: spaceId,
    name: id,
    color: "blue",
    created_at: "2026-01-01T00:00:00Z",
    totals: [],
    has_transactions: false,
  };
}
