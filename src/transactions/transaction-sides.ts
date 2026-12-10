import type { Account } from "../accounts/account-queries";
import type { Contributor } from "../contributors/read-contributors";
import { type DebtType, type Tab, typeOf } from "./transaction-tabs";
import type { TransactionType } from "./transaction-writes";

// A contributor stands where an account would: paying for an expense, or at either end of a
// transfer, never both ends, and only with an account in their own space.
export function resolveSides(input: SidesInput): Sides {
  const { tab, refund, debt, isRule, fromId, toId, accounts, contributors } = input;
  const givingBack = tab === "transfer" && contributors.some(({ id }) => id === toId);
  const fromContributors =
    !isRule && ((tab === "expense" && !refund) || (tab === "transfer" && !givingBack))
      ? contributors
      : [];
  const fromContributor = fromContributors.find(({ id }) => id === fromId);
  // A contributor the tab no longer offers gives way to an account.
  const fromAccount = fromContributor
    ? undefined
    : (accounts.find(({ id }) => id === fromId) ??
      (contributors.some(({ id }) => id === fromId) ? accounts[0] : undefined));
  const toAccounts = fromContributor
    ? accounts.filter(({ space_id }) => space_id === fromContributor.space_id)
    : accounts.filter(({ id }) => id !== fromAccount?.id);
  const toContributors =
    !isRule && tab === "transfer" && fromAccount
      ? contributors.filter(({ space_id }) => space_id === fromAccount.space_id)
      : [];
  const toPickedAccount = toAccounts.find(({ id }) => id === toId);
  const toContributor = toContributors.find(({ id }) => id === toId);
  const type = withContributor(typeOf(tab, { refund, debt }), { fromContributor, toContributor });
  const side = sideOf(type);
  const picked = {
    from: { account: fromAccount, contributor: fromContributor },
    to: { account: toPickedAccount, contributor: toContributor },
  };
  return {
    fromContributors,
    fromAccount,
    fromContributor,
    toAccounts,
    toContributors,
    toPickedAccount,
    toContributor,
    type,
    account: side.account ? picked[side.account].account : undefined,
    toAccount: type === "transfer" ? toPickedAccount : undefined,
    contributor: side.contributor ? picked[side.contributor].contributor : undefined,
  };
}

// What the From and To pickers hold for a draft.
export function pickedSides(draft: {
  type: TransactionType;
  accountId: string | null;
  toAccountId: string | null;
  contributorId: string | null;
}): { from: string; to: string } {
  const side = sideOf(draft.type);
  const account = draft.accountId ?? "";
  const contributor = draft.contributorId ?? "";
  return {
    from: side.contributor === "from" ? contributor : side.account === "from" ? account : "",
    to:
      side.contributor === "to"
        ? contributor
        : side.account === "to"
          ? account
          : (draft.toAccountId ?? ""),
  };
}

// An expense paid from a contributor is what they paid; a transfer from or to one is money they
// chipped in or were given back.
function withContributor(
  type: TransactionType,
  { fromContributor, toContributor }: PickedContributors,
): TransactionType {
  switch (type) {
    case "expense":
      return fromContributor ? "paid_by" : type;
    case "transfer":
      if (fromContributor) return "chipped_in";
      return toContributor ? "given_back" : type;
    case "refund":
    case "income":
    case "given":
    case "received":
    case "forgave":
    case "forgiven":
    case "paid_by":
    case "chipped_in":
    case "given_back":
      return type;
  }
}

type PickedContributors = { fromContributor?: Contributor; toContributor?: Contributor };

type Side = "from" | "to";

// Which picker holds the account the transaction names, and which the contributor, if any.
function sideOf(type: TransactionType): { account: Side | null; contributor: Side | null } {
  switch (type) {
    case "paid_by":
      return { account: null, contributor: "from" };
    case "chipped_in":
      return { account: "to", contributor: "from" };
    case "given_back":
      return { account: "from", contributor: "to" };
    case "expense":
    case "refund":
    case "income":
    case "transfer":
    case "given":
    case "received":
    case "forgave":
    case "forgiven":
      return { account: "from", contributor: null };
  }
}

export type SidesInput = {
  tab: Tab;
  refund: boolean;
  debt: DebtType;
  isRule: boolean;
  fromId: string | undefined;
  toId: string;
  accounts: Account[];
  contributors: Contributor[];
};

export type Sides = {
  fromContributors: Contributor[];
  fromAccount: Account | undefined;
  fromContributor: Contributor | undefined;
  toAccounts: Account[];
  toContributors: Contributor[];
  toPickedAccount: Account | undefined;
  toContributor: Contributor | undefined;
  type: TransactionType;
  account: Account | undefined;
  toAccount: Account | undefined;
  contributor: Contributor | undefined;
};
