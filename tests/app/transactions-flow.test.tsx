// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addAccount,
  choose,
  createSharedSpace,
  goHome,
  openApp,
  openNewTransaction,
  openSignedIn,
  openSpaces,
  picked,
  recordTransaction,
  signIn,
  uniqueName,
  user,
} from "../support/app";
import { defined, existingUser, password, signInLink, sql } from "../support/local-instance";

beforeEach(() => localStorage.clear());
afterEach(cleanup);
afterAll(() => sql.end());

describe("transactions", () => {
  it("records an expense, which lowers the account's balance", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "100" });

    await recordTransaction({ amount: "25.50", category: "Groceries", title: "Market" });

    const list = within(screen.getByRole("main"));
    expect((await list.findByRole("link", { name: /Market/ })).textContent).toMatch(/-\$25\.50/);
    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await accounts.findByRole("link", { name: /Checking/ })).textContent).toMatch(
      /\$74\.50/,
    );
    const recent = within(screen.getByRole("region", { name: "Recent transactions" }));
    expect(await recent.findByRole("link", { name: /Market/ })).toBeTruthy();
  });

  it("records a refund, which gives money back to the account", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "100" });

    await recordTransaction({
      type: "Refund",
      amount: "20",
      category: "Shopping",
      title: "Returned shoes",
    });

    const list = within(screen.getByRole("main"));
    expect((await list.findByRole("link", { name: /Returned shoes/ })).textContent).toMatch(
      /\+\$20\.00/,
    );
    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await accounts.findByRole("link", { name: /Checking/ })).textContent).toMatch(
      /\$120\.00/,
    );
  });

  it("turns an expense into a refund, which gives the money back", async () => {
    const ana = uniqueName("Ana");
    await openSignedIn(ana);
    await addAccount({ name: "Checking", openingBalance: "100" });
    await recordTransaction({ amount: "25.50", category: "Shopping", title: "Shoes" });

    await user.click(await screen.findByRole("link", { name: /Shoes/ }));
    const details = within(await screen.findByRole("region", { name: "Details" }));
    await user.click(details.getByLabelText(/Refund/));
    await user.click(details.getByRole("button", { name: "Save" }));

    expect(await details.findByText("Saved.")).toBeTruthy();
    const history = within(screen.getByRole("region", { name: "History" }));
    expect(
      await history.findByText(
        new RegExp(`^${ana} changed “Shoes” from an expense .* to a refund`),
      ),
    ).toBeTruthy();
    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await accounts.findByRole("link", { name: /Checking/ })).textContent).toMatch(
      /\$125\.50/,
    );
  });

  it("transfers between spaces, which a member of one sees but can't change", async () => {
    const ben = uniqueName("Ben");
    const family = uniqueName("Family");
    const benUser = await existingUser(ben);
    await openSignedIn(uniqueName("Ana"));
    await createSharedSpace(family, [ben]);
    await addAccount({ name: "Joint", space: family, openingBalance: "" });
    await addAccount({ name: "Wallet", space: "Private", openingBalance: "100" });

    await recordTransaction({ type: "Transfer", amount: "40", account: "Wallet", to: "Joint" });

    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await accounts.findByRole("link", { name: /Wallet/ })).textContent).toMatch(/\$60\.00/);
    expect(accounts.getByRole("link", { name: /Joint/ }).textContent).toMatch(/\$40\.00/);

    cleanup();
    localStorage.clear();
    openApp(signInLink());
    await signIn(benUser.email, password);
    await user.click(defined((await screen.findAllByRole("link", { name: "Transactions" }))[0]));
    await user.click(await screen.findByRole("link", { name: /Transfer/ }));
    expect(await screen.findByText("From another space to “Joint”")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete transaction" })).toBeNull();
  });

  it("shows the date picked in the user's date format", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Cash", openingBalance: "" });
    await user.click(defined((await screen.findAllByRole("link", { name: "Profile" }))[0]));
    const formats = within(await screen.findByRole("region", { name: "Language and formats" }));
    await user.selectOptions(formats.getByLabelText("Dates"), "day_month_year");
    await user.click(formats.getByRole("button", { name: "Save" }));
    await formats.findByText("Saved.");

    await openNewTransaction();
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2026-03-04");

    expect(screen.getByText("04/03/2026")).toBeTruthy();
  });

  it("starts from the last account used, and suggests the category a title had", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "" });
    await addAccount({ name: "Cash", openingBalance: "" });
    await recordTransaction({
      amount: "3",
      account: "Cash",
      category: "Eating out",
      title: "Bakery",
    });

    await openNewTransaction();
    await user.type(screen.getByLabelText("Title"), " bakery ");

    expect(picked("Paid from")).toMatch(/^Cash/);
    expect(picked("Category")).toBe("Eating out");
    await choose("Category", "Groceries");
    await user.type(screen.getByLabelText("Title"), "s");
    expect(picked("Category")).toBe("Groceries");
  });

  it("fills in what a past title was last time, once picked", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "" });
    await addAccount({ name: "Cash", openingBalance: "" });
    await recordTransaction({
      amount: "3",
      account: "Cash",
      category: "Eating out",
      title: "Bakery",
    });
    await recordTransaction({
      type: "Income",
      amount: "1000",
      account: "Checking",
      category: "Salary",
      title: "Payday",
    });

    await openNewTransaction();
    await user.type(screen.getByLabelText("Title"), "bak");
    const suggestion = screen.getByRole("option", { name: /^Bakery/ });
    expect(suggestion.textContent).toMatch(/Eating out · Cash.*-\$3\.00/);
    await user.click(suggestion);

    expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Bakery");
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe("3.00");
    expect(picked("Paid from")).toMatch(/^Cash/);
    expect(picked("Category")).toBe("Eating out");

    await user.clear(screen.getByLabelText("Title"));
    await user.type(screen.getByLabelText("Title"), "pay");
    await user.keyboard("{ArrowDown}{Enter}");

    expect(screen.getByRole("tab", { name: "Income", selected: true })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe("1,000.00");
    expect(picked("Account")).toMatch(/^Checking/);
    expect(picked("Category")).toBe("Salary");
  });

  it("drops a category from another space when the account changes", async () => {
    const family = uniqueName("Family");
    await openSignedIn(uniqueName("Ana"));
    await createSharedSpace(family, []);
    await addAccount({ name: "Joint", space: family, openingBalance: "" });
    await addAccount({ name: "Wallet", space: "Private", openingBalance: "" });

    await openNewTransaction();
    await choose("Paid from", "Wallet");
    await choose("Category", "Groceries");
    await choose("Paid from", "Joint");

    expect(picked("Category")).toBe("Choose a category");
  });

  it("deletes a transaction once confirmed, and returns to the list", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "" });
    await recordTransaction({ amount: "9", category: "Gifts given", title: "Mistake" });

    await user.click(await screen.findByRole("link", { name: /Mistake/ }));
    await user.click(await screen.findByRole("button", { name: "Delete transaction" }));
    const dialog = within(screen.getByRole("dialog", { name: "Delete “Mistake”?" }));
    await user.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("No transactions yet.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Transactions", level: 1 })).toBeTruthy();
  });

  it("restores a deleted transaction from its account's history", async () => {
    const ana = uniqueName("Ana");
    await openSignedIn(ana);
    await addAccount({ name: "Checking", openingBalance: "100" });
    await recordTransaction({ amount: "9", category: "Gifts given", title: "Present" });
    await user.click(await screen.findByRole("link", { name: /Present/ }));
    await user.click(await screen.findByRole("button", { name: "Delete transaction" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    await screen.findByText("No transactions yet.");

    await goHome();
    const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
    await user.click(await accounts.findByRole("link", { name: /Checking/ }));
    await user.click(await screen.findByRole("link", { name: "History" }));
    await user.click(await screen.findByRole("button", { name: "Restore" }));

    expect(await screen.findByText(new RegExp(`^${ana} restored “Present”`))).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
    await goHome();
    const restored = within(await screen.findByRole("region", { name: "Accounts" }));
    expect((await restored.findByRole("link", { name: /Checking/ })).textContent).toMatch(
      /\$91\.00/,
    );
  });

  it("restores a deleted transaction from its space's activity", async () => {
    const ana = uniqueName("Ana");
    await openSignedIn(ana);
    await addAccount({ name: "Checking", openingBalance: "" });
    await recordTransaction({ amount: "9", category: "Gifts given", title: "Present" });
    await user.click(await screen.findByRole("link", { name: /Present/ }));
    await user.click(await screen.findByRole("button", { name: "Delete transaction" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    await screen.findByText("No transactions yet.");

    await openSpaces();
    await user.click(await screen.findByRole("link", { name: /^Private/ }));
    await user.click(await screen.findByRole("link", { name: "Activity" }));
    await user.click(await screen.findByRole("button", { name: "Restore" }));

    expect(await screen.findByText(new RegExp(`^${ana} restored “Present”`))).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
  });

  it("refuses an amount that isn't above zero", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "" });
    await openNewTransaction();

    await user.type(screen.getByLabelText("Amount"), "0");
    await choose("Category", "Groceries");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/above zero/);
  });
});

describe("identical transactions on a day", () => {
  it("read as one line with their count and sum, which opens to each of them", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "100" });
    for (const title of ["Yogurt", "Yogurt", "Yogurt", "Yogurt light"])
      await recordTransaction({ amount: "0.99", category: "Groceries", title });

    const list = within(screen.getByRole("main"));
    const units = await list.findByRole("button", { name: /^Yogurt ×3/ });
    expect(units.textContent).toMatch(/-\$2\.97/);
    expect(units.getAttribute("aria-expanded")).toBe("false");
    expect(list.getAllByRole("link", { name: /Yogurt/ })).toHaveLength(1);
    expect(list.getByRole("link", { name: /Yogurt light/ }).textContent).toMatch(/-\$0\.99/);
    expect(list.getByText("-$3.96")).toBeTruthy();

    await user.click(units);

    expect(units.getAttribute("aria-expanded")).toBe("true");
    const each = list.getAllByRole("link", { name: /^Yogurt(?! light)/ });
    expect(each).toHaveLength(3);
    for (const unit of each) expect(unit.textContent).toMatch(/-\$0\.99/);
    expect(new Set(each.map((unit) => unit.getAttribute("href"))).size).toBe(3);
    expect(list.getByText("-$3.96")).toBeTruthy();
    await user.click(defined(each[1]));
    expect(await screen.findByRole("region", { name: "Details" })).toBeTruthy();
  });
});

describe("the amount's calculator", () => {
  beforeEach(async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "100" });
    await openNewTransaction();
  });

  it("works the amount out from what's already typed, sums before products", async () => {
    await user.type(screen.getByLabelText("Amount"), "10");

    await user.click(screen.getByRole("button", { name: "Calculator" }));
    const calculator = within(await screen.findByRole("dialog", { name: "Calculator" }));
    for (const key of ["plus", "2", "decimal point", "5", "times", "2"])
      await user.click(calculator.getByRole("button", { name: key }));
    await user.click(calculator.getByRole("button", { name: "Use amount" }));

    expect(screen.getByLabelText("Amount")).toHaveProperty("value", "15.00");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("groups with parentheses, closing any left open", async () => {
    await user.click(screen.getByRole("button", { name: "Calculator" }));
    const calculator = within(await screen.findByRole("dialog", { name: "Calculator" }));
    for (const key of ["open parenthesis", "1", "0", "plus", "5", "close parenthesis", "times"])
      await user.click(calculator.getByRole("button", { name: key }));
    for (const key of ["open parenthesis", "2", "minus", "1", "decimal point", "5"])
      await user.click(calculator.getByRole("button", { name: key }));
    await user.click(calculator.getByRole("button", { name: "Use amount" }));

    expect(screen.getByLabelText("Amount")).toHaveProperty("value", "7.50");
  });

  it("leaves the amount as it was when closed without using it", async () => {
    await user.type(screen.getByLabelText("Amount"), "10");

    await user.click(screen.getByRole("button", { name: "Calculator" }));
    const calculator = within(await screen.findByRole("dialog", { name: "Calculator" }));
    await user.click(calculator.getByRole("button", { name: "plus" }));
    await user.click(calculator.getByRole("button", { name: "5" }));
    await user.click(calculator.getByRole("button", { name: "Cancel" }));

    expect(screen.getByLabelText("Amount")).toHaveProperty("value", "10");
  });
});

describe("a transaction left half-filled", () => {
  beforeEach(async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Checking", openingBalance: "100" });
    await openNewTransaction();
    await user.type(screen.getByLabelText("Title"), "Market");
    await user.type(screen.getByLabelText("Amount"), "12.50");
    await choose("Category", "Groceries");
    await user.type(screen.getByLabelText("Note"), "for the party");
    await goHome();
  });

  it("is still there when the user comes back to the form", async () => {
    await openNewTransaction();

    expect(screen.getByLabelText("Title")).toHaveProperty("value", "Market");
    expect(screen.getByLabelText("Amount")).toHaveProperty("value", "12.50");
    expect(picked("Category")).toBe("Groceries");
    expect(screen.getByLabelText("Note")).toHaveProperty("value", "for the party");
  });

  it("can be thrown away to start over", async () => {
    await openNewTransaction();

    await user.click(screen.getByRole("button", { name: "Start over" }));

    expect(screen.getByLabelText("Title")).toHaveProperty("value", "");
    expect(screen.getByLabelText("Amount")).toHaveProperty("value", "");
    expect(screen.getByLabelText("Note")).toHaveProperty("value", "");
    await goHome();
    await openNewTransaction();
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "");
  });

  it("is gone once saved, so the next one starts blank", async () => {
    await openNewTransaction();
    await user.click(screen.getByRole("button", { name: "Add transaction" }));
    await screen.findByRole("heading", { name: "Transactions", level: 1 });

    await openNewTransaction();

    expect(screen.getByLabelText("Title")).toHaveProperty("value", "");
    expect(screen.getByLabelText("Amount")).toHaveProperty("value", "");
  });
});

// What the field shows: the chosen option, or the placeholder.
describe("pickers", () => {
  it("narrow their options as the user types, but keep only an option", async () => {
    await openSignedIn(uniqueName("Ana"));
    await addAccount({ name: "Cash", openingBalance: "" });
    await addAccount({ name: "Checking", openingBalance: "" });
    await openNewTransaction();
    await choose("Paid from", "Cash");

    const account = screen.getByRole("combobox", { name: "Paid from" });
    await user.clear(account);
    await user.type(account, "chec");
    expect(
      screen.getAllByRole("option").map((option) => option.getAttribute("aria-label")),
    ).toEqual(["Checking"]);
    await user.clear(account);
    await user.type(account, "Savings");
    await user.tab();

    expect(picked("Paid from")).toBe("Cash");
  });
});
