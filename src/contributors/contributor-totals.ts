import { groupBy } from "../group-by.ts";

// Whatever a contributor chips in or pays posts out of them, and money given back posts in. Only
// what they paid has a category.
export function totalsOf(postings: readonly Posting[], paidFor: Set<string>): ContributorTotals[] {
  return [...groupBy(postings, ({ currency }) => currency)]
    .map(([currency, inCurrency]) => {
      const paid = inCurrency.filter(({ transaction_id }) => paidFor.has(transaction_id));
      const moved = inCurrency.filter(({ transaction_id }) => !paidFor.has(transaction_id));
      return {
        currency,
        chippedIn: negated(sum(moved.filter(({ amount }) => amount < 0))),
        paid: negated(sum(paid)),
        givenBack: sum(moved.filter(({ amount }) => amount > 0)),
        putIn: negated(sum(inCurrency)),
      };
    })
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

function sum(postings: readonly Posting[]): number {
  return postings.reduce((total, { amount }) => total + amount, 0);
}

// Not -amount, which turns nothing into -0, and that shows as "-$0.00".
function negated(amount: number): number {
  return 0 - amount;
}

// In minor units of the currency. What they put in is what they chipped in and paid, less what was
// given back.
export type ContributorTotals = {
  currency: string;
  chippedIn: number;
  paid: number;
  givenBack: number;
  putIn: number;
};

type Posting = { transaction_id: string; currency: string; amount: number };
