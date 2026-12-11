// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addAccount,
  choose,
  createSharedSpace,
  goHome,
  recordTransaction,
  openNewTransaction,
  openSignedIn,
  openSpaces,
  uniqueName,
  user,
} from "../support/app";
import { defined, sql } from "../support/local-instance";

beforeEach(() => localStorage.clear());
afterEach(cleanup);
afterAll(() => sql.end());

describe("who put in what", () => {
  it("shows what each person put into a shared space, leaving gifts out, and how to settle evenly", async () => {
    const { ana } = await familyWithWallet();
    await addContributor("Mom");
    await momChippedIn("100");
    await transfer({ from: "Wallet", to: "Cash", amount: "300" });
    await transfer({ from: "Wallet", to: "Cash", amount: "50", gift: true });

    const rows = await putInRows();

    expect(rows).toEqual([
      [ana, "$300.00", "75% · 50%", "takes out $375.00"],
      ["Mom", "$100.00", "25% · 50%", "takes out $175.00"],
    ]);
  });

  it("shows whoever took out more than they put in below zero, with no share", async () => {
    const { ana } = await familyWithWallet();
    await addContributor("Mom");
    await momChippedIn("40");
    await transfer({ from: "Cash", to: "Wallet", amount: "25" });

    expect(await putInRows()).toEqual([
      ["Mom", "$40.00", "100% · 50%", "takes out $90.00"],
      [ana, "-$25.00", "– · 50%", "takes out $25.00"],
    ]);
  });

  it("settles to the target shares set on the space's screen, leaving a reserve as it is", async () => {
    const { ana, family } = await familyWithWallet();
    await addAccount({ name: "Reserve", openingBalance: "3000", space: family });
    await user.click(screen.getByRole("button", { name: "Keep out of settling" }));
    await screen.findByRole("button", { name: "Bring into settling" });
    await addContributor("Mom");
    await setTargetShares({ [ana]: "3", Mom: "1" });
    await transfer({ from: "Wallet", to: "Cash", amount: "300" });

    expect(await putInRows()).toEqual([
      [ana, "$300.00", "100% · 75%", "takes out $375.00"],
      ["Mom", "$0.00", "– · 25%", "takes out $25.00"],
    ]);
  });

  it("tells the space's activity who changed a target share or kept an account out", async () => {
    const { ana, family } = await familyWithWallet();
    await addAccount({ name: "Reserve", openingBalance: "3000", space: family });
    await user.click(screen.getByRole("button", { name: "Keep out of settling" }));
    await screen.findByRole("button", { name: "Bring into settling" });
    await addContributor("Mom");
    await setTargetShares({ Mom: "2" });

    await user.click(screen.getByRole("link", { name: "Activity" }));

    expect(await screen.findByText(`${ana} set Mom's target share to 2`)).toBeTruthy();
    expect(screen.getByText(`${ana} kept Reserve out of settling`)).toBeTruthy();
  });

  it("settles by only putting in when chosen, and remembers the choice", async () => {
    const { ana } = await familyWithWallet();
    await addContributor("Mom");
    await momChippedIn("100");
    await transfer({ from: "Wallet", to: "Cash", amount: "300" });
    await putInRows();

    await user.click(screen.getByRole("tab", { name: "Only put in" }));
    await goHome();

    expect(await putInRows()).toEqual([
      [ana, "$300.00", "75% · 50%", "even"],
      ["Mom", "$100.00", "25% · 50%", "puts in $200.00"],
    ]);
  });

  it("follows the one period picker on the screen in both reports", async () => {
    await familyWithWallet();
    await transfer({ from: "Wallet", to: "Cash", amount: "100" });
    await recordTransaction({ amount: "20", account: "Cash", category: "Groceries" });
    await user.click(defined((await screen.findAllByRole("link", { name: "Reports" }))[0]));
    const byCategory = within(await screen.findByRole("region", { name: "By category" }));
    const putIn = within(await screen.findByRole("region", { name: "Who put in what" }));
    expect(await byCategory.findByRole("button", { name: /^Groceries/ })).toBeTruthy();
    expect(putIn.getByRole("table")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Last month" }));

    expect(byCategory.queryByRole("button", { name: /^Groceries/ })).toBeNull();
    expect(within(putIn.getByRole("table")).getAllByRole("cell")[0]?.textContent).toBe("$0.00");
    expect(screen.getAllByRole("button", { name: "Last month" })).toHaveLength(1);
  });

  it("offers a gift only for money put into a shared space", async () => {
    await familyWithWallet();
    await openNewTransaction();
    await user.click(screen.getByRole("tab", { name: "Transfer" }));

    await choose("From", "Wallet");
    await choose("To", "Cash");
    expect(screen.queryByRole("checkbox", { name: /Gift/ })).toBeTruthy();

    await choose("From", "Cash");
    await choose("To", "Wallet");
    expect(screen.queryByRole("checkbox", { name: /Gift/ })).toBeNull();

    await user.click(screen.getByRole("tab", { name: "Expense" }));
    expect(screen.queryByRole("checkbox", { name: /Gift/ })).toBeNull();
  });

  it("offers a gift on a repeating transfer into a shared space", async () => {
    await familyWithWallet();
    await openNewTransaction();
    await user.click(screen.getByRole("tab", { name: "Transfer" }));
    await choose("From", "Wallet");
    await choose("To", "Cash");

    await user.click(screen.getByLabelText(/Repeat/));

    expect(screen.queryByRole("checkbox", { name: /Gift/ })).toBeTruthy();
  });
});

async function familyWithWallet(): Promise<{ ana: string; family: string }> {
  const ana = uniqueName("Ana");
  await openSignedIn(ana);
  const family = uniqueName("Family");
  await createSharedSpace(family, []);
  await addAccount({ name: "Cash", openingBalance: "100", space: family });
  await addAccount({ name: "Wallet", openingBalance: "1000", space: "Private" });
  return { ana, family };
}

async function transfer({
  from,
  to,
  amount,
  gift = false,
}: {
  from: string;
  to: string;
  amount: string;
  gift?: boolean;
}) {
  await openNewTransaction();
  await user.click(screen.getByRole("tab", { name: "Transfer" }));
  await user.type(screen.getByLabelText("Amount"), amount);
  await choose("From", from);
  await choose("To", to);
  if (gift) await user.click(screen.getByRole("checkbox", { name: /Gift/ }));
  await user.click(screen.getByRole("button", { name: "Add transaction" }));
  await screen.findByRole("heading", { name: "Transactions", level: 1 });
}

async function putInRows(): Promise<string[][]> {
  await user.click(defined((await screen.findAllByRole("link", { name: "Reports" }))[0]));
  const card = within(await screen.findByRole("region", { name: "Who put in what" }));
  const table = await card.findByRole("table");
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => [
      within(row).getByRole("rowheader").textContent ?? "",
      ...within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent ?? ""),
    ]);
}

// The space is the only shared one the new user is in, so its screen is the one with contributors.
async function momChippedIn(amount: string) {
  await user.click(screen.getByRole("link", { name: "Mom chipped in" }));
  await user.type(await screen.findByLabelText("Amount"), amount);
  await user.click(screen.getByRole("button", { name: "Add transaction" }));
  await screen.findByRole("heading", { name: "Mom", level: 1 });
}

async function addContributor(name: string) {
  await openFamily();
  const contributors = within(await screen.findByRole("region", { name: "Contributors" }));
  await user.click(contributors.getByRole("link", { name: "Add a contributor" }));
  await user.type(await screen.findByLabelText("Name"), name);
  await user.click(screen.getByRole("button", { name: "Add contributor" }));
  await screen.findByRole("heading", { name, level: 1 });
}

async function setTargetShares(shares: Record<string, string>) {
  await openFamily();
  const card = within(await screen.findByRole("region", { name: "Target shares" }));
  for (const [name, share] of Object.entries(shares)) {
    const field = await card.findByLabelText(name);
    await user.clear(field);
    await user.type(field, share);
  }
  await user.click(card.getByRole("button", { name: "Save shares" }));
  await card.findByText("Saved.");
}

async function openFamily() {
  await openSpaces();
  const shared = await screen.findAllByRole("link", { name: /Family/ });
  await user.click(defined(shared[0]));
}
