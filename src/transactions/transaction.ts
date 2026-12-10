import type { TFunction } from "i18next";
import type { Category } from "../categories/category-queries";
import { useContributors } from "../contributors/contributor-queries";
import type { Contributor } from "../contributors/read-contributors";
import { useCounterparties } from "../counterparties/counterparty-queries";
import type { Counterparty } from "../counterparties/read-counterparties";
import type { Transaction } from "./transaction-queries";

export function transactionLabel(
  transaction: Pick<Transaction, "title" | "category_id" | "counterparty_id" | "contributor_id">,
  { categories, counterparties, contributors }: Outsiders & { categories: Category[] },
  t: TFunction,
): string {
  if (transaction.title !== null) return transaction.title;
  const category = categories.find(({ id }) => id === transaction.category_id);
  const counterparty = counterparties.find(({ id }) => id === transaction.counterparty_id);
  const contributor = contributors.find(({ id }) => id === transaction.contributor_id);
  return counterparty?.name ?? category?.name ?? contributor?.name ?? t("transactions.transfer");
}

// Whoever outside the app's users a transaction's money came from or went to.
export type Outsiders = { counterparties: Counterparty[]; contributors: Contributor[] };

// Rules neither give, receive nor chip in money, so they name no one.
export const noOutsiders: Outsiders = { counterparties: [], contributors: [] };

// Undefined until both have loaded.
export function useOutsiders(): Outsiders | undefined {
  const { data: counterparties } = useCounterparties();
  const { data: contributors } = useContributors();
  return counterparties && contributors ? { counterparties, contributors } : undefined;
}

// Seen from one account, a transfer leaves or reaches it. Seen whole, it only moves money between
// two, so it has no sign. Neither has a forgiven debt, which reaches and leaves the same account.
// Seen from a counterparty, money given or received shows what it changed in the debt, which may
// be in another currency than what moved. What a contributor paid leaves no account, but is spent.
export function shownAmount(transaction: Transaction, seenFrom?: SeenFrom): ShownAmount {
  const { contributor_amount, contributor_currency } = transaction;
  if (
    transaction.type === "paid_by" &&
    contributor_amount !== null &&
    contributor_currency !== null
  ) {
    return {
      accountId: null,
      amount: contributor_amount,
      currency: contributor_currency,
      direction: "out",
    };
  }
  const moved = movedAmount(transaction, seenFrom?.kind === "account" ? seenFrom.id : undefined);
  const { debt_amount, debt_currency } = transaction;
  if (seenFrom?.kind !== "counterparty" || debt_amount === null || debt_currency === null) {
    return moved;
  }
  return { ...moved, amount: debt_amount, currency: debt_currency };
}

function movedAmount(transaction: Transaction, accountId: string | undefined): ShownAmount {
  const leaving = sideOf(
    transaction.from_account_id,
    transaction.from_amount,
    transaction.from_currency,
  );
  const reaching = sideOf(
    transaction.to_account_id,
    transaction.to_amount,
    transaction.to_currency,
  );
  if (leaving && reaching) {
    if (leaving.accountId === reaching.accountId) return { ...leaving, direction: "between" };
    if (accountId === reaching.accountId) return { ...reaching, direction: "in" };
    if (accountId === leaving.accountId) return { ...leaving, direction: "out" };
    return { ...leaving, direction: "between" };
  }
  if (reaching) return { ...reaching, direction: "in" };
  if (leaving) return { ...leaving, direction: "out" };
  throw new Error(`Transaction ${transaction.id} shows no account`);
}

// Money leaving shows below zero. A transfer seen whole only moves money, so it shows as moved.
export function signedAmount({ amount, direction }: ShownAmount): number {
  switch (direction) {
    case "in":
    case "between":
      return amount;
    case "out":
      return -amount;
  }
}

// The accounts a transaction already uses, which it keeps even once archived.
export function accountsOf(transaction: Transaction): string[] {
  return [transaction.from_account_id, transaction.to_account_id].filter((id) => id !== null);
}

function sideOf(accountId: string | null, amount: number | null, currency: string | null) {
  if (accountId === null || amount === null || currency === null) return null;
  return { accountId, amount, currency };
}

// Whose list a transaction shows in.
export type SeenFrom = { kind: "account" | "counterparty"; id: string };

// No account for what a contributor paid.
export type ShownAmount = {
  accountId: string | null;
  amount: number;
  currency: string;
  direction: "in" | "out" | "between";
};
