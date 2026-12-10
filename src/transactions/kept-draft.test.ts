import { describe, expect, it } from "vitest";
import { parseDraft } from "./kept-draft";

const kept = {
  type: "expense",
  date: "2026-05-01",
  title: "Rice",
  note: "",
  accountId: "bank",
  amount: 1000,
  categoryId: "food",
  toAccountId: null,
  toAmount: null,
  counterpartyId: null,
  debtCurrency: null,
  debtAmount: null,
};

describe("reading a kept draft", () => {
  it("restores a draft kept before contributors existed", () => {
    expect(parseDraft(JSON.stringify(kept))).toMatchObject({
      accountId: "bank",
      contributorId: null,
      paidIn: null,
    });
  });

  it("restores a draft with no account, also when it was kept with an empty one", () => {
    const paidBy = { ...kept, type: "paid_by", contributorId: "mom", paidIn: "BRL" };

    expect(parseDraft(JSON.stringify({ ...paidBy, accountId: null }))?.accountId).toBeNull();
    expect(parseDraft(JSON.stringify({ ...paidBy, accountId: "" }))?.accountId).toBeNull();
  });

  it("restores nothing from something that is not a draft", () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("{")).toBeNull();
  });
});
