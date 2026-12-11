import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { App } from "../../src/App";
import { defined, existingUser, password, signInLink } from "./local-instance";

// The default second isn't enough for a screen waiting on the database while other files run.
configure({ asyncUtilTimeout: 5000 });

export const user = userEvent.setup();

// jsdom has no modal dialogs. Opening and closing are all the app asks of them.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  this.open = false;
};

// Nor the pickers a date input opens.
HTMLInputElement.prototype.showPicker = function () {};

export function openApp(url: string) {
  window.location.hash = new URL(url).hash;
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

export async function openSignedIn(name: string) {
  const signedIn = await existingUser(name);
  openApp(signInLink());
  await signIn(signedIn.email, password);
  await screen.findByRole("heading", { name: new RegExp(`, ${name}$`) });
  return signedIn;
}

export async function signIn(email: string, withPassword: string) {
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), withPassword);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

export async function openSpaces() {
  await user.click(defined((await screen.findAllByRole("link", { name: "Profile" }))[0]));
  await user.click(await screen.findByRole("link", { name: "Manage spaces" }));
}

export async function createSharedSpace(name: string, memberNames: string[]) {
  await openNewSpace();
  const form = within(await screen.findByRole("region", { name: "Details" }));
  await user.type(form.getByLabelText("Name"), name);
  for (const member of memberNames) await user.click(await form.findByLabelText(member));
  await user.click(form.getByRole("button", { name: "Create space" }));
  await screen.findByRole("heading", { name, level: 1 });
}

export async function openNewSpace() {
  await openSpaces();
  await user.click(await screen.findByRole("link", { name: "New space" }));
  await screen.findByRole("heading", { name: "New shared space", level: 1 });
}

type NewAccount = { name: string; openingBalance: string; space?: string; currency?: string };

export async function addAccount({ name, openingBalance, space, currency }: NewAccount) {
  await openNewAccount();
  if (space) await user.selectOptions(screen.getByLabelText("Space"), space);
  if (currency) await choose("Currency", new RegExp(`^${currency} · `));
  await user.type(screen.getByLabelText("Name"), name);
  if (openingBalance) await user.type(screen.getByLabelText("Opening balance"), openingBalance);
  await user.click(screen.getByRole("button", { name: "Add account" }));
  await screen.findByRole("heading", { name, level: 1 });
}

export async function openNewAccount() {
  await goHome();
  await user.click(await screen.findByRole("link", { name: "Add account" }));
  await screen.findByRole("heading", { name: "New account" });
}

export async function goHome() {
  await user.click(defined((await screen.findAllByRole("link", { name: "Home" }))[0]));
}

type NewTransaction = {
  type?: "Expense" | "Refund" | "Income" | "Transfer";
  amount: string;
  // The account money leaves, or reaches for an income or refund.
  account?: string;
  category?: string;
  to?: string;
  title?: string;
  date?: string;
};

// Through the app's own form, landing on the transactions list.
export async function recordTransaction({
  type,
  amount,
  account,
  category,
  to,
  title,
  date,
}: NewTransaction) {
  await openNewTransaction();
  if (title) await user.type(screen.getByLabelText("Title"), title);
  if (date) {
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), date);
  }
  if (type === "Refund") await user.click(screen.getByLabelText(/Refund/));
  else if (type) await user.click(screen.getByRole("tab", { name: type }));
  await user.type(screen.getByLabelText("Amount"), amount);
  if (account) await choose(accountPicker(type), account);
  if (to) await choose("To", to);
  if (category) await choose("Category", category);
  await user.click(screen.getByRole("button", { name: "Add transaction" }));
  await screen.findByRole("heading", { name: "Transactions", level: 1 });
}

function accountPicker(type: NewTransaction["type"]): string {
  if (type === "Transfer") return "From";
  if (type === undefined || type === "Expense") return "Paid from";
  return "Account";
}

type NewDebt = {
  direction: "I gave" | "I received";
  amount: string;
  account: string;
  counterparty: string;
};

// Through the Debt tab, adding the counterparty as it goes.
export async function recordDebt({ direction, amount, account, counterparty }: NewDebt) {
  await openNewTransaction();
  await user.click(screen.getByRole("tab", { name: "Debt" }));
  await user.click(screen.getByRole("radio", { name: new RegExp(direction) }));
  await user.type(screen.getByLabelText("Amount"), amount);
  await choose("Account", account);
  await user.type(screen.getByRole("combobox", { name: "Counterparty" }), counterparty);
  await user.click(screen.getByRole("option", { name: `Add “${counterparty}”` }));
  await user.click(screen.getByRole("button", { name: "Add transaction" }));
  await screen.findByRole("heading", { name: "Transactions", level: 1 });
}

export async function openNewTransaction() {
  await user.click(defined(screen.getAllByRole("link", { name: "Add transaction" })[0]));
  await screen.findByRole("heading", { name: "New transaction" });
}

export async function choose(picker: string, option: string | RegExp) {
  await user.click(screen.getByRole("combobox", { name: picker }));
  await user.click(await screen.findByRole("option", { name: option }));
  // Headless UI hands focus back to the picker a frame after a choice. Only a loaded test runner is
  // quick enough to click or type elsewhere before then, and would have focus pulled away mid-step.
  await new Promise((frame) => requestAnimationFrame(frame));
}

export function picked(picker: string): string {
  const field = screen.getByRole("combobox", { name: picker });
  if (!(field instanceof HTMLInputElement)) throw new Error(`${picker} isn't a text field`);
  return field.value || field.placeholder;
}

// Users pile up across test runs, and the member checklist finds them by name.
export { uniqueName } from "./local-instance";
