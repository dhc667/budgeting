// Shared with the app CLI, which runs under Node's type stripping: import only with extensions.
import type { AppSupabase } from "../supabase/client.ts";
import type { Database } from "../supabase/database.ts";

export async function addTransaction(supabase: AppSupabase, id: string, draft: TransactionDraft) {
  const { error } = await supabase.rpc("add_transaction", {
    transaction_id: id,
    ...draftArgs(draft),
  });
  if (error) throw error;
}

export async function updateTransaction(
  supabase: AppSupabase,
  transactionId: string,
  draft: TransactionDraft,
) {
  const { error } = await supabase.rpc("update_transaction", {
    transaction_id: transactionId,
    ...draftArgs(draft),
  });
  if (error) throw error;
}

export async function deleteTransaction(supabase: AppSupabase, transactionId: string) {
  const { error } = await supabase.rpc("delete_transaction", { transaction_id: transactionId });
  if (error) throw error;
}

export async function restoreTransaction(supabase: AppSupabase, transactionId: string) {
  const { error } = await supabase.rpc("restore_transaction", { transaction_id: transactionId });
  if (error) throw error;
}

// A transaction's postings have one of the shapes `transaction_type` names, unless a category
// changed kind since: money leaving into an income category then edits as income.
export function draftOf(transaction: DraftSource, categories: Category[]): TransactionDraft {
  const type = transaction.type ?? typeFromCategory(transaction, categories);
  const leaves = leavesAccount(type);
  const accountCurrency = leaves ? transaction.from_currency : transaction.to_currency;
  const debtExchanged =
    transaction.debt_currency !== null && transaction.debt_currency !== accountCurrency;
  const paidByContributor = type === "paid_by";
  return {
    type,
    date: transaction.date,
    title: transaction.title ?? "",
    note: transaction.note ?? "",
    accountId: leaves ? transaction.from_account_id : transaction.to_account_id,
    amount:
      (paidByContributor
        ? transaction.contributor_amount
        : leaves
          ? transaction.from_amount
          : transaction.to_amount) ?? 0,
    categoryId: transaction.category_id,
    toAccountId: type === "transfer" ? transaction.to_account_id : null,
    toAmount: type === "transfer" ? transaction.to_amount : null,
    counterpartyId: transaction.counterparty_id,
    debtCurrency: debtExchanged ? transaction.debt_currency : null,
    debtAmount: debtExchanged ? transaction.debt_amount : null,
    contributorId: transaction.contributor_id,
    paidIn: paidByContributor ? transaction.contributor_currency : null,
    gift: transaction.gift,
  };
}

// A draft may still hold what another type used; only what its own type uses is saved.
function draftArgs(draft: TransactionDraft) {
  const otherSide = otherSideOf(draft.type);
  const paidByContributor = draft.type === "paid_by";
  return {
    transaction_type: draft.type,
    transaction_date: draft.date,
    title: draft.title,
    note: draft.note,
    account: draft.accountId,
    amount: draft.amount,
    category: otherSide === "category" ? draft.categoryId : null,
    to_account: otherSide === "toAccount" ? draft.toAccountId : null,
    to_amount: toAmountOf(draft),
    counterparty: otherSide === "counterparty" ? draft.counterpartyId : null,
    debt_currency: otherSide === "counterparty" ? draft.debtCurrency : null,
    contributor: usesContributor(draft.type) ? draft.contributorId : null,
    paid_in: paidByContributor ? draft.paidIn : null,
    gift: canBeGift(draft.type) && draft.gift,
  };
}

// The amount reaching the other account of a transfer, or what money given or received in another
// currency changed in the debt.
function toAmountOf(draft: TransactionDraft): number | null {
  switch (otherSideOf(draft.type)) {
    case "toAccount":
      return draft.toAmount;
    case "counterparty":
      return draft.debtCurrency === null ? null : draft.debtAmount;
    case "category":
    case "contributor":
      return null;
  }
}

// Where the money comes from or goes to, besides the account the draft names. A forgiven debt also
// goes to a built-in category, which the instance picks. What a contributor paid names a contributor
// in place of the account.
export function otherSideOf(
  type: TransactionType,
): "category" | "toAccount" | "counterparty" | "contributor" {
  switch (type) {
    case "expense":
    case "refund":
    case "income":
    case "paid_by":
      return "category";
    case "chipped_in":
    case "given_back":
      return "contributor";
    case "transfer":
      return "toAccount";
    case "given":
    case "received":
    case "forgave":
    case "forgiven":
      return "counterparty";
  }
}

export function usesContributor(type: TransactionType): boolean {
  switch (type) {
    case "chipped_in":
    case "paid_by":
    case "given_back":
      return true;
    case "expense":
    case "refund":
    case "income":
    case "transfer":
    case "given":
    case "received":
    case "forgave":
    case "forgiven":
      return false;
  }
}

// Money reaching a shared space from outside it: from a contributor, or from someone's private
// space. Only that can be a gift.
export function putsMoneyIn(
  type: TransactionType,
  transferred: { from: SpaceKind | undefined; to: SpaceKind | undefined },
): boolean {
  if (!canBeGift(type)) return false;
  return type !== "transfer" || (transferred.from === "private" && transferred.to === "shared");
}

// The kind of the space an account is in; unknown when the account or its space isn't known.
export function spaceKindOf(
  spaceId: string | undefined,
  spaces: readonly { id: string; private: boolean }[],
): SpaceKind | undefined {
  const space = spaces.find(({ id }) => id === spaceId);
  if (space === undefined) return undefined;
  return space.private ? "private" : "shared";
}

function canBeGift(type: TransactionType): boolean {
  switch (type) {
    case "transfer":
    case "chipped_in":
    case "paid_by":
      return true;
    case "expense":
    case "refund":
    case "income":
    case "given":
    case "received":
    case "forgave":
    case "forgiven":
    case "given_back":
      return false;
  }
}

// A forgiven debt both reaches and leaves its account, by the same amount. What a contributor paid
// has no account.
function leavesAccount(type: TransactionType): boolean {
  switch (type) {
    case "expense":
    case "transfer":
    case "given":
    case "forgave":
    case "given_back":
      return true;
    case "refund":
    case "income":
    case "received":
    case "forgiven":
    case "chipped_in":
    case "paid_by":
      return false;
  }
}

function typeFromCategory(transaction: DraftSource, categories: Category[]): TransactionType {
  const category = categories.find(({ id }) => id === transaction.category_id);
  switch (category?.kind) {
    case "income":
      return "income";
    case "expense":
      return transaction.to_account_id === null ? "expense" : "refund";
    case undefined:
      return "transfer";
  }
}

type DraftSource = Pick<
  Database["public"]["Views"]["transaction_details"]["Row"],
  | "type"
  | "date"
  | "title"
  | "note"
  | "from_account_id"
  | "from_amount"
  | "to_account_id"
  | "to_amount"
  | "category_id"
  | "counterparty_id"
  | "debt_amount"
  | "debt_currency"
  | "from_currency"
  | "to_currency"
  | "contributor_id"
  | "contributor_amount"
  | "contributor_currency"
  | "gift"
>;

type Category = Pick<Database["public"]["Views"]["categories"]["Row"], "id" | "kind">;

export type TransactionType = Database["public"]["Enums"]["transaction_type"];

// Amounts in minor units of the account they leave or reach, always above zero. A debt in another
// currency than the account's has its own amount, in minor units of that currency. What a
// contributor paid has no account, so `accountId` is empty and the amount is in `paidIn`.
// Repeating transactions have no contributor, so their draft always names an account.
export type AccountDraft = TransactionDraft & { accountId: string };

export function withAccount(draft: TransactionDraft): AccountDraft | null {
  return draft.accountId === null ? null : { ...draft, accountId: draft.accountId };
}

export type TransactionDraft = {
  type: TransactionType;
  date: string;
  title: string;
  note: string;
  accountId: string | null;
  amount: number;
  categoryId: string | null;
  toAccountId: string | null;
  toAmount: number | null;
  counterpartyId: string | null;
  debtCurrency: string | null;
  debtAmount: number | null;
  contributorId: string | null;
  paidIn: string | null;
  gift: boolean;
};

export type SpaceKind = "private" | "shared";
