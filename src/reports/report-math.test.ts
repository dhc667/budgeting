import { describe, expect, it } from "vitest";
import type { LatestRates, RateHistory } from "../rates/convert";
import { netWorth } from "../rates/net-worth";
import type { DateRange } from "../format/days";
import type { DisplayConversion } from "../rates/convert-dated";
import { allTime } from "./periods";
import {
  categoryTotals,
  incomeVsExpense,
  netWorthSeries,
  type PutInReport,
  putInTotals,
  type SettleWay,
} from "./report-math";
import type { CategoryFlow, FlowCategory, Movement } from "./read-reports";
import type { PutIn } from "./read-put-in";
import type { Settling } from "./read-settling";
import type { TargetShare } from "../spaces/target-shares";

const usd = { code: "USD", decimals: 2 };
const currencies = [usd, { code: "EUR", decimals: 2 }, { code: "CUP", decimals: 2 }];
// A euro is worth 2 dollars until February, and 4 after.
const history: RateHistory = new Map([
  [
    "EUR",
    [
      { date: "2026-01-01", rate: 0.5 },
      { date: "2026-02-01", rate: 0.25 },
    ],
  ],
]);
const display: DisplayConversion = { currencies, currency: usd, history };

describe("spending by category", () => {
  const period = { from: "2026-01-01", to: "2026-01-31" };

  it("totals each category over the period, biggest first, net of refunds", () => {
    const result = spending(
      [
        flow({ category: "Food", net: 100 }),
        flow({ category: "Food", net: -30, day: "2026-01-20" }),
        flow({ category: "Rent", net: 500, day: "2026-01-31" }),
        flow({ category: "Fun", net: 40, day: "2026-02-01" }),
        flow({ category: "Pay", kind: "income", net: 900 }),
      ],
      period,
      display,
    );

    expect(result.categories.map(({ name, amount }) => [name, amount])).toEqual([
      ["Rent", 500],
      ["Food", 70],
    ]);
    expect(result.total).toBe(570);
    expect(result.missing).toEqual([]);
  });

  it("counts a day exactly on either end of the period, and none outside it", () => {
    const result = spending(
      [
        flow({ category: "Before", net: 1, day: "2025-12-31" }),
        flow({ category: "First", net: 10, day: "2026-01-01" }),
        flow({ category: "Last", net: 100, day: "2026-01-31" }),
        flow({ category: "After", net: 1_000, day: "2026-02-01" }),
      ],
      period,
      display,
    );

    expect(result.categories.map(({ name }) => name)).toEqual(["Last", "First"]);
    expect(result.total).toBe(110);
  });

  it("leaves a side of the period open when its bound is empty", () => {
    const flows = [
      flow({ category: "Old", net: 1, day: "2020-01-01" }),
      flow({ category: "New", net: 10, day: "2030-01-01" }),
    ];

    expect(spending(flows, { from: "", to: "2026-01-01" }, display).total).toBe(1);
    expect(spending(flows, { from: "2026-01-01", to: "" }, display).total).toBe(10);
    expect(spending(flows, allTime, display).total).toBe(11);
  });

  it("shares the spending out among the categories, none to one refunded more than it spent", () => {
    const result = spending(
      [
        flow({ category: "Rent", net: 300 }),
        flow({ category: "Food", net: 100 }),
        flow({ category: "Gift", net: -200 }),
      ],
      period,
      display,
    );

    expect(result.categories.map(({ name, share }) => [name, share])).toEqual([
      ["Rent", 0.75],
      ["Food", 0.25],
      ["Gift", 0],
    ]);
  });

  it("totals income the same way, when asked for it", () => {
    const flows = [
      flow({ category: "Salary", kind: "income", net: 900 }),
      flow({ category: "Rent", net: 500 }),
    ];

    const result = categoryTotals(flows, "income", period, display);

    expect(result.categories.map(({ name, amount }) => [name, amount])).toEqual([["Salary", 900]]);
    expect(result.total).toBe(900);
  });

  it("counts a subcategory in its category, and lists it under it", () => {
    const result = spending(
      [
        flow({ category: "Food", net: 100 }),
        flow({ category: "Food", subcategory: "Snacks", net: 300 }),
        flow({ category: "Food", subcategory: "Coffee", net: 200 }),
        flow({ category: "Rent", net: 400 }),
      ],
      period,
      display,
    );

    expect(result.categories.map(({ name, amount, share }) => [name, amount, share])).toEqual([
      ["Food", 600, 0.6],
      ["Rent", 400, 0.4],
    ]);
    expect(result.categories[0]?.subcategories.map(({ name, share }) => [name, share])).toEqual([
      ["Snacks", 0.3],
      ["Coffee", 0.2],
    ]);
  });

  it("slices by subcategory, each category keeping a slice for what it took outside them", () => {
    const result = spending(
      [
        flow({ category: "Food", net: 100 }),
        flow({ category: "Food", subcategory: "Snacks", net: 300 }),
        flow({ category: "Rent", net: 400 }),
        flow({ category: "Fun", subcategory: "Games", net: 200 }),
      ],
      period,
      display,
    );

    expect(result.subcategorySlices.map(({ id, name, share }) => [id, name, share])).toEqual([
      ["rent", "Rent", 0.4],
      ["snacks", "Snacks", 0.3],
      ["games", "Games", 0.2],
      ["food", "Food", 0.1],
    ]);
  });

  it("orders subcategory slices by their own amounts, not their category's", () => {
    const result = spending(
      [
        flow({ category: "A", subcategory: "B", net: 5 }),
        flow({ category: "A", subcategory: "C", net: 5 }),
        flow({ category: "D", net: 6 }),
      ],
      period,
      display,
    );

    expect(result.categories.map(({ name }) => name)).toEqual(["A", "D"]);
    expect(result.subcategorySlices.map(({ name }) => name)).toEqual(["D", "B", "C"]);
  });

  it("converts each flow at the rate of its own day", () => {
    const result = spending(
      [
        flow({ currency: "EUR", net: 100, day: "2026-01-10" }),
        flow({ currency: "EUR", net: 100, day: "2026-02-10" }),
      ],
      { from: "2026-01-01", to: "2026-02-28" },
      display,
    );

    expect(result.total).toBe(200 + 400);
  });

  it("leaves out a currency without a rate on the day, naming its first such day", () => {
    const result = spending(
      [
        flow({ net: 100 }),
        flow({ currency: "CUP", net: 7_000, day: "2026-01-20" }),
        flow({ currency: "CUP", net: 7_000, day: "2026-01-05" }),
        flow({ currency: "EUR", net: 10, day: "2025-12-31" }),
      ],
      { from: "2025-12-01", to: "2026-01-31" },
      display,
    );

    expect(result.total).toBe(100);
    expect(result.missing).toEqual([
      { currency: "CUP", day: "2026-01-05" },
      { currency: "EUR", day: "2025-12-31" },
    ]);
  });
});

describe("income vs. expense", () => {
  it("totals income and expense per month and their difference", () => {
    const result = incomeVsExpense(
      [
        flow({ kind: "income", net: 1_000, day: "2026-01-02" }),
        flow({ kind: "expense", net: 300, day: "2026-01-15" }),
        flow({ kind: "expense", net: -50, day: "2026-01-16" }),
        flow({ kind: "expense", currency: "EUR", net: 100, day: "2026-02-03" }),
        flow({ kind: "income", net: 5, day: "2025-12-31" }),
      ],
      ["2026-01", "2026-02", "2026-03"],
      display,
    );

    expect(result.months).toEqual([
      { month: "2026-01", income: 1_000, expense: 250, difference: 750 },
      { month: "2026-02", income: 0, expense: 400, difference: -400 },
      { month: "2026-03", income: 0, expense: 0, difference: 0 },
    ]);
  });

  it("leaves out what has no rate", () => {
    const result = incomeVsExpense(
      [flow({ currency: "CUP", net: 9, day: "2026-01-02" })],
      ["2026-01"],
      display,
    );

    expect(result.months[0]).toMatchObject({ income: 0, expense: 0 });
    expect(result.missing).toEqual([{ currency: "CUP", day: "2026-01-02" }]);
  });
});

describe("net worth over time", () => {
  it("has a point per day from the first movement, each converted at that day's rate", () => {
    const result = netWorthSeries(
      [
        move({ ledgerId: "bank", amount: 1_000, day: "2026-01-30" }),
        move({ ledgerId: "euros", currency: "EUR", amount: 100, day: "2026-01-31" }),
        move({ ledgerId: "bank", amount: -250, day: "2026-02-02" }),
      ],
      "2026-02-02",
      display,
    );

    expect(result.points.map(({ day, total }) => [day, total])).toEqual([
      ["2026-01-30", 1_000],
      ["2026-01-31", 1_200],
      ["2026-02-01", 1_400],
      ["2026-02-02", 1_150],
    ]);
  });

  it("leaves an account out of the days before its currency's first rate, and names the first", () => {
    const result = netWorthSeries(
      [
        move({ ledgerId: "bank", amount: 100, day: "2025-12-30" }),
        move({ ledgerId: "euros", currency: "EUR", amount: 100, day: "2025-12-30" }),
      ],
      "2026-01-02",
      display,
    );

    expect(result.points.map(({ day, total }) => [day, total])).toEqual([
      ["2025-12-30", 100],
      ["2025-12-31", 100],
      ["2026-01-01", 300],
      ["2026-01-02", 300],
    ]);
    expect(result.missing).toEqual([{ currency: "EUR", day: "2025-12-30" }]);
  });

  it("adds what counterparties owe and takes off what is owed to them, after debts", () => {
    const result = netWorthSeries(
      [
        move({ ledgerId: "bank", amount: 1_000, day: "2026-01-30" }),
        move({ ledgerId: "dad", holding: "debt", amount: 300, day: "2026-01-30" }),
        move({
          ledgerId: "dad",
          holding: "debt",
          currency: "EUR",
          amount: -100,
          day: "2026-01-31",
        }),
      ],
      "2026-01-31",
      display,
    );

    expect(result.points).toEqual([
      { day: "2026-01-30", total: 1_000, afterDebts: 1_300 },
      { day: "2026-01-31", total: 1_000, afterDebts: 1_100 },
    ]);
    expect(result.hasDebts).toBe(true);
  });

  it("has no points before anything is recorded", () => {
    expect(netWorthSeries([], "2026-02-02", display)).toEqual({
      points: [],
      missing: [],
      hasDebts: false,
    });
  });

  it("leaves out an account's currency on days it has no rate, and names the first one", () => {
    const result = netWorthSeries(
      [
        move({ ledgerId: "bank", amount: 100, day: "2026-01-01" }),
        move({ ledgerId: "havana", currency: "CUP", amount: 9_000, day: "2026-01-02" }),
      ],
      "2026-01-03",
      display,
    );

    expect(result.points.map(({ total }) => total)).toEqual([100, 100, 100]);
    expect(result.missing).toEqual([{ currency: "CUP", day: "2026-01-02" }]);
  });

  it("ends at the net worth the dashboard shows, future-dated movements included", () => {
    const movements = [
      move({ ledgerId: "bank", amount: 1_001, day: "2026-01-10" }),
      move({ ledgerId: "euros", currency: "EUR", amount: 333, day: "2026-01-20" }),
      move({ ledgerId: "euros", currency: "EUR", amount: 1, day: "2026-03-01" }),
    ];
    const latest: LatestRates = new Map([
      ["EUR", { currency: "EUR", date: "2026-02-01", rate: 0.25, stale: false }],
    ]);

    const { points } = netWorthSeries(movements, "2026-02-15", display);
    const card = netWorth(
      [
        { name: "bank", currency: "USD", balance: 1_001 },
        { name: "euros", currency: "EUR", balance: 334 },
      ],
      currencies,
      usd,
      latest,
    );

    expect(points.at(-1)?.total).toBe(card.total);
  });
});

describe("who put in what", () => {
  const january = { from: "2026-01-01", to: "2026-01-31" };

  it("nets what each person put in over the period, biggest first, with their share", () => {
    const result = whoPutIn([
      putIn({ who: "Ana", amount: 300 }),
      putIn({ who: "Ana", amount: -100 }),
      putIn({ who: "Grandma", amount: 600 }),
      putIn({ who: "Ana", amount: 1000, day: "2026-02-01" }),
    ]);

    expect(result.people).toEqual([
      expect.objectContaining({ name: "Grandma", amount: 600, share: 0.75 }),
      expect.objectContaining({ name: "Ana", amount: 200, share: 0.25 }),
    ]);
  });

  it("gives whoever took out more than they put in no share", () => {
    const result = whoPutIn([
      putIn({ who: "Ana", amount: 400 }),
      putIn({ who: "Grandma", amount: -100 }),
    ]);

    expect(result.people).toEqual([
      expect.objectContaining({ name: "Ana", amount: 400, share: 1 }),
      expect.objectContaining({ name: "Grandma", amount: -100, share: null }),
    ]);
  });

  it("converts at each day's rate and leaves out other spaces and whoever nets to nothing", () => {
    const result = whoPutIn([
      putIn({ who: "Ana", amount: 100, currency: "EUR" }),
      putIn({ who: "Grandma", amount: 50 }),
      putIn({ who: "Grandma", amount: -50 }),
      putIn({ who: "Ana", amount: 999, spaceId: "trip" }),
    ]);

    expect(result.people).toEqual([expect.objectContaining({ name: "Ana", amount: 200 })]);
  });

  it("lists everyone with a target share, even with nothing put in", () => {
    const result = whoPutIn([putIn({ who: "Ana", amount: 100 })], {
      shares: [share("Ana"), share("Bea")],
    });

    expect(result.people.map(({ name, amount }) => [name, amount])).toEqual([
      ["Ana", 100],
      ["Bea", 0],
    ]);
  });

  it("settles to the target shares, emptying the accounts, by putting in or taking out", () => {
    const evenly = { shares: [share("Ana"), share("Bea")] };
    const entries = [putIn({ who: "Ana", amount: 1000 }), putIn({ who: "Bea", amount: 600 })];

    expect(moves(whoPutIn(entries, evenly))).toEqual([
      ["Ana", 0.5, -200],
      ["Bea", 0.5, 200],
    ]);
    expect(moves(whoPutIn(entries, { ...evenly, balances: [usdHeld(100)] }))).toEqual([
      ["Ana", 0.5, -250],
      ["Bea", 0.5, 150],
    ]);
  });

  it("settles by only putting in, up to whoever is furthest above their share", () => {
    const result = whoPutIn(
      [putIn({ who: "Ana", amount: 1000 }), putIn({ who: "Bea", amount: 600 })],
      { shares: [share("Ana"), share("Bea")], balances: [usdHeld(100)], way: "onlyPutIn" },
    );

    expect(moves(result)).toEqual([
      ["Ana", 0.5, 0],
      ["Bea", 0.5, 400],
    ]);
  });

  it("splits by the weights of the target shares", () => {
    const result = whoPutIn([putIn({ who: "Ana", amount: 300 })], {
      shares: [share("Ana", 2), share("Bea", 1)],
    });

    expect(moves(result)).toEqual([
      ["Ana", 2 / 3, -100],
      ["Bea", 1 / 3, 100],
    ]);
  });

  it("leaves whoever has no target share out of settling", () => {
    const result = whoPutIn(
      [putIn({ who: "Cleo", amount: 500 }), putIn({ who: "Ana", amount: 100 })],
      { shares: [share("Ana"), share("Bea")] },
    );

    expect(moves(result)).toEqual([
      ["Cleo", null, null],
      ["Ana", 0.5, -50],
      ["Bea", 0.5, 50],
    ]);
  });

  it("converts what the accounts hold at today's rate", () => {
    const result = whoPutIn([], {
      shares: [share("Ana")],
      balances: [{ currency: "EUR", amount: 100 }],
      today: "2026-02-10",
    });

    expect(result.balance).toBe(400);
    expect(moves(result)).toEqual([["Ana", 1, -400]]);
  });

  // January's report for the family space, settling by putting in or taking out unless told.
  function whoPutIn(
    entries: PutIn[],
    {
      shares = [],
      balances = [],
      way = "putInOrTakeOut",
      today = "2026-01-31",
    }: Partial<Omit<Settling, "spaceId">> & { way?: SettleWay; today?: string } = {},
  ) {
    return putInTotals(
      entries,
      { spaceId: "family", shares, balances },
      january,
      display,
      way,
      today,
    );
  }
});

function moves({ people }: PutInReport) {
  return people.map(({ name, target, move }) => [name, target, move]);
}

function share(name: string, weight = 1): TargetShare {
  return { who: { id: name, name, kind: "user" }, weight };
}

function usdHeld(amount: number) {
  return { currency: "USD", amount };
}

function putIn({
  who,
  spaceId = "family",
  day = "2026-01-10",
  currency = "USD",
  amount,
}: {
  who: string;
  spaceId?: string;
  day?: string;
  currency?: string;
  amount: number;
}): PutIn {
  return { spaceId, who: { id: who, name: who, kind: "user" }, day, currency, amount };
}

// What was spent in the period, with the arguments in the order of every call below.
function spending(flows: CategoryFlow[], period: DateRange, conversion: DisplayConversion) {
  return categoryTotals(flows, "expense", period, conversion);
}

type FlowOverrides = Partial<Omit<CategoryFlow, "category" | "subcategory">> & {
  category?: string;
  subcategory?: string;
};

function flow({ category = "Food", subcategory, ...overrides }: FlowOverrides): CategoryFlow {
  return {
    day: "2026-01-10",
    currency: "USD",
    kind: "expense",
    category: named(category),
    subcategory: subcategory === undefined ? null : named(subcategory),
    net: 0,
    ...overrides,
  };
}

function named(name: string): FlowCategory {
  return { id: name.toLowerCase(), name, icon: "tag", color: "blue", spaceId: "space-1" };
}

function move(overrides: Partial<Movement>): Movement {
  return {
    ledgerId: "bank",
    holding: "account",
    currency: "USD",
    day: "2026-01-01",
    amount: 0,
    ...overrides,
  };
}
