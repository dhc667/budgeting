// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addAccount,
  choose,
  createSharedSpace,
  goHome,
  openNewTransaction,
  picked,
  openSignedIn,
  openSpaces,
  uniqueName,
  user,
} from "../support/app";
import { defined, sql } from "../support/local-instance";

beforeEach(() => localStorage.clear());
afterEach(cleanup);
afterAll(() => sql.end());

describe("contributors", () => {
  it("chips money into a shared account, raising net worth without owing it back", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");

    await user.click(screen.getByRole("link", { name: "Mom chipped in" }));
    await user.type(await screen.findByLabelText("Amount"), "30");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    const putIn = within(await screen.findByRole("region", { name: "Put in" }));
    expect(await putIn.findByText("Put in $30.00")).toBeTruthy();
    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await accounts.findByRole("link", { name: /Cash/ })).textContent).toMatch(/\$130\.00/);
    const netWorth = within(screen.getByRole("region", { name: "Net worth" }));
    expect(await netWorth.findByText("$130.00")).toBeTruthy();
    expect(netWorth.queryByText(/After debts/)).toBeNull();
  });

  it("records what a contributor paid as spending that leaves every account alone", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");

    await openNewTransaction();
    await choose("Paid from", "Mom");
    expect(screen.getByRole("combobox", { name: "Paid in" })).toBeTruthy();
    await user.type(screen.getByLabelText("Amount"), "20");
    await choose("Category", "Groceries");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    const paid = await screen.findByRole("link", { name: /Groceries/ });
    expect(paid.textContent).toMatch(/Paid by Mom/);
    expect(paid.textContent).toMatch(/-\$20\.00/);
    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await accounts.findByRole("link", { name: /Cash/ })).textContent).toMatch(/\$100\.00/);
    await openContributor(family, "Mom");
    const putIn = within(await screen.findByRole("region", { name: "Put in" }));
    expect(putIn.getByText("Put in $20.00")).toBeTruthy();
    expect(putIn.getByText("chipped in $0.00, paid $20.00, given back $0.00")).toBeTruthy();
  });

  it("gives money back to a contributor, taking it off what they put in", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await user.click(screen.getByRole("link", { name: "Mom chipped in" }));
    await user.type(await screen.findByLabelText("Amount"), "50");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));
    await screen.findByRole("heading", { name: "Mom", level: 1 });

    await user.click(screen.getByRole("link", { name: "Gave Mom money back" }));
    await user.type(await screen.findByLabelText("Amount"), "15");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    const putIn = within(await screen.findByRole("region", { name: "Put in" }));
    expect(await putIn.findByText("Put in $35.00")).toBeTruthy();
    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await accounts.findByRole("link", { name: /Cash/ })).textContent).toMatch(/\$135\.00/);
  });

  it("chips in as a transfer from the contributor into an account of their space", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");

    await openNewTransaction();
    await user.click(screen.getByRole("tab", { name: "Transfer" }));
    await choose("From", "Mom");
    await choose("To", "Cash");
    await user.type(screen.getByLabelText("Amount"), "25");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    await screen.findByRole("link", { name: /Mom/ });
    await openContributor(family, "Mom");
    const putIn = within(await screen.findByRole("region", { name: "Put in" }));
    expect(putIn.getByText("Put in $25.00")).toBeTruthy();
  });

  it("counts what a contributor paid in a budget that names them, not in one limited to accounts", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await addBudget(family, "Mom food", "Mom");
    await addBudget(family, "Cash food", "Cash");

    await recordPaidBy("20");

    expect(await standing("Mom food")).toMatch(/\$20\.00.*of \$400\.00/);
    expect(await standing("Cash food")).toMatch(/\$0\.00.*of \$400\.00/);
  });

  it("tells accounts and contributors apart in what a budget is limited to", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await user.click(defined(screen.getAllByRole("link", { name: "Budgets" })[0]));
    await user.click(await screen.findByRole("link", { name: "New budget" }));
    await user.selectOptions(await screen.findByLabelText("Space"), family);

    await user.click(screen.getByRole("button", { name: /^Accounts/ }));
    await user.click(screen.getByRole("checkbox", { name: "Cash" }));
    await user.click(screen.getByRole("checkbox", { name: "Mom" }));

    expect(screen.getByRole("button", { name: /^Accounts/ }).textContent).toContain(
      "1 account, 1 contributor",
    );
  });

  it("offers contributors only where an account pays or a transfer starts or ends", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await openNewTransaction();

    const offered = async (picker: string) => {
      await user.click(screen.getByRole("combobox", { name: picker }));
      const names = screen.queryAllByRole("option").map(({ textContent }) => textContent);
      await user.keyboard("{Escape}");
      return names.some((name) => name?.includes("Mom"));
    };
    const paidFrom = await offered("Paid from");
    await user.click(screen.getByRole("tab", { name: "Income" }));
    const income = await offered("Account");
    await user.click(screen.getByRole("tab", { name: "Transfer" }));
    const transfer = [await offered("From"), await offered("To")];

    expect({ paidFrom, income, transfer }).toEqual({
      paidFrom: true,
      income: false,
      transfer: [true, true],
    });
  });

  it("offers no contributors on a repeating transaction", async () => {
    const family = await sharedSpaceWithCash();
    await addAccount({ name: "Bank", openingBalance: "", space: family });
    await addContributor(family, "Mom");
    await openNewTransaction();
    await user.type(screen.getByLabelText("Title"), "Rent");
    await user.type(screen.getByLabelText("Amount"), "50");
    await choose("Category", "Bills & utilities");
    await user.click(screen.getByLabelText(/Repeat/));
    await user.click(screen.getByRole("button", { name: "Repeat from then" }));
    await screen.findByRole("heading", { name: "Recurring transactions", level: 1 });
    await user.click(await screen.findByRole("link", { name: /Rent/ }));
    await screen.findByRole("heading", { name: "Rent", level: 1 });

    const offered = async (picker: string) => {
      await user.click(screen.getByRole("combobox", { name: picker }));
      const names = screen.queryAllByRole("option").map(({ textContent }) => textContent);
      await user.keyboard("{Escape}");
      return names.some((name) => name?.includes("Mom"));
    };
    const paidFrom = await offered("Paid from");
    await user.click(screen.getByRole("tab", { name: "Transfer" }));

    expect({ paidFrom, from: await offered("From"), to: await offered("To") }).toEqual({
      paidFrom: false,
      from: false,
      to: false,
    });
  });

  it("edits what a contributor paid, keeping the contributor and currency", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await recordPaidBy("20");

    await openTransaction(/Groceries/);
    expect(picked("Paid from")).toMatch(/^Mom/);
    expect(picked("Paid in")).toMatch(/USD/);
    await changeAmount("35");

    expect(await putInTotal(family, "Mom")).toBe("Put in $35.00");
  });

  it("edits a contributor's chip-in, from the contributor into the account", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await recordChipIn("30");

    await openTransaction(/\$30\.00/);
    expect(picked("From")).toMatch(/^Mom/);
    expect(picked("To")).toMatch(/^Cash/);
    await changeAmount("45");

    expect(await putInTotal(family, "Mom")).toBe("Put in $45.00");
  });

  it("edits a give-back, from the account to the contributor", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await recordChipIn("50");
    await user.click(screen.getByRole("link", { name: "Gave Mom money back" }));
    await user.type(await screen.findByLabelText("Amount"), "15");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));
    await screen.findByRole("heading", { name: "Mom", level: 1 });

    await openTransaction(/\$15\.00/);
    expect(picked("From")).toMatch(/^Cash/);
    expect(picked("To")).toMatch(/^Mom/);
    await changeAmount("20");

    expect(await putInTotal(family, "Mom")).toBe("Put in $30.00");
  });

  it("brings a deleted contributor transaction back into the totals", async () => {
    const family = await sharedSpaceWithCash();
    await addContributor(family, "Mom");
    await recordPaidBy("20");
    await openTransaction(/Groceries/);
    await user.click(await screen.findByRole("button", { name: "Delete transaction" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    await screen.findByText("No transactions yet.");
    expect(await putInTotal(family, "Mom")).toBe("Nothing put in yet.");

    await openSpace(family);
    await user.click(await screen.findByRole("link", { name: "Activity" }));
    await user.click(await screen.findByRole("button", { name: "Restore" }));
    await screen.findByText(/ restored /);

    expect(await putInTotal(family, "Mom")).toBe("Put in $20.00");
  });

  it("has no contributors in the private space", async () => {
    await openSignedIn(uniqueName("Ana"));

    await openSpaces();
    await user.click(await screen.findByRole("link", { name: /Private/ }));
    await screen.findByRole("heading", { name: "Private", level: 1 });

    expect(screen.queryByRole("region", { name: "Contributors" })).toBeNull();
  });
});

async function recordPaidBy(amount: string) {
  await openNewTransaction();
  await choose("Paid from", "Mom");
  await user.type(screen.getByLabelText("Amount"), amount);
  await choose("Category", "Groceries");
  await user.click(screen.getByRole("button", { name: "Add transaction" }));
  await screen.findByRole("link", { name: /Groceries/ });
}

async function addBudget(space: string, name: string, payer: string) {
  await user.click(defined(screen.getAllByRole("link", { name: "Budgets" })[0]));
  await user.click(await screen.findByRole("link", { name: "New budget" }));
  await screen.findByRole("heading", { name: "New budget", level: 1 });
  await user.selectOptions(screen.getByLabelText("Space"), space);
  await user.type(screen.getByLabelText("Name"), name);
  await user.type(screen.getByLabelText("Limit"), "400");
  await user.click(screen.getByRole("button", { name: /^Accounts/ }));
  await user.click(screen.getByRole("checkbox", { name: payer }));
  await user.click(screen.getByRole("button", { name: "Add budget" }));
  await screen.findByRole("heading", { name, level: 1 });
}

async function standing(name: string): Promise<string | null> {
  await user.click(defined(screen.getAllByRole("link", { name: "Budgets" })[0]));
  await user.click(await screen.findByRole("link", { name: new RegExp(`^${name}`) }));
  await screen.findByRole("heading", { name, level: 1 });
  return (await screen.findByRole("region", { name: "This period" })).textContent;
}

async function recordChipIn(amount: string) {
  await user.click(screen.getByRole("link", { name: "Mom chipped in" }));
  await user.type(await screen.findByLabelText("Amount"), amount);
  await user.click(screen.getByRole("button", { name: "Add transaction" }));
  await screen.findByRole("heading", { name: "Mom", level: 1 });
}

async function openTransaction(name: RegExp) {
  await user.click(await screen.findByRole("link", { name }));
  await screen.findByRole("button", { name: "Delete transaction" });
}

async function changeAmount(amount: string) {
  const details = within(screen.getByRole("region", { name: "Details" }));
  await user.clear(details.getByLabelText("Amount"));
  await user.type(details.getByLabelText("Amount"), amount);
  await user.click(details.getByRole("button", { name: "Save" }));
  await details.findByText("Saved.");
}

async function putInTotal(space: string, contributor: string): Promise<string | null> {
  await openContributor(space, contributor);
  const putIn = within(await screen.findByRole("region", { name: "Put in" }));
  return (await putIn.findByText(/^(Put in |Nothing put in yet)/)).textContent;
}

async function sharedSpaceWithCash(): Promise<string> {
  await openSignedIn(uniqueName("Ana"));
  const family = uniqueName("Family");
  await createSharedSpace(family, []);
  await addAccount({ name: "Cash", openingBalance: "100", space: family });
  return family;
}

async function addContributor(space: string, name: string) {
  await openSpace(space);
  const contributors = within(await screen.findByRole("region", { name: "Contributors" }));
  await user.click(contributors.getByRole("link", { name: "Add a contributor" }));
  await user.type(await screen.findByLabelText("Name"), name);
  await user.click(screen.getByRole("button", { name: "Add contributor" }));
  await screen.findByRole("heading", { name, level: 1 });
}

async function openContributor(space: string, name: string) {
  await openSpace(space);
  const contributors = within(await screen.findByRole("region", { name: "Contributors" }));
  await user.click(contributors.getByRole("link", { name: new RegExp(name) }));
  await screen.findByRole("heading", { name, level: 1 });
}

async function openSpace(name: string) {
  await openSpaces();
  await user.click(await screen.findByRole("link", { name: new RegExp(name) }));
  await screen.findByRole("heading", { name, level: 1 });
}
