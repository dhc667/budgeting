import { spawnSync } from "node:child_process";
import { mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import * as z from "zod";
import {
  existingUser,
  instance,
  password,
  privateSpaceOf,
  signedInAs,
  uniqueName,
} from "../support/local-instance";

let envFile: string;

beforeEach(() => {
  envFile = join(mkdtempSync(join(tmpdir(), "app-cli-")), ".env.instance");
  writeFileSync(
    envFile,
    `SUPABASE_URL=${instance.supabaseUrl}\nSUPABASE_PUBLISHABLE_KEY=${instance.publishableKey}\n`,
  );
});

describe("signing in to the app CLI", () => {
  it("keeps a session that later commands use, until logout", async () => {
    const { email, userId } = await existingUser("Ana");

    expect(login(email).status).toBe(0);
    expect(json(app(["whoami", "--json", "user_id,email,display_name"]))).toEqual({
      user_id: userId,
      email,
      display_name: "Ana",
    });

    expect(app(["logout"]).status).toBe(0);
    const after = app(["whoami"]);
    expect(after.stderr).toContain("Not signed in");
    expect(after.status).toBe(1);
  });

  it("keeps the session where only the user can read it", async () => {
    const { email } = await existingUser("Ana");

    login(email);

    expect(statSync(`${envFile}.session`).mode & 0o777).toBe(0o600);
  });

  it("signs nobody in with a wrong password", async () => {
    const { email } = await existingUser("Ana");

    const run = app(["login", "--email", email, "--password-stdin"], "not the password");

    expect(run.stderr).toContain("Could not sign in");
    expect(run.status).toBe(1);
    expect(app(["whoami"]).status).toBe(1);
  });
});

describe("the app CLI, signed in", () => {
  let ana: Awaited<ReturnType<typeof existingUser>>;

  beforeEach(async () => {
    ana = await existingUser("Ana");
    login(ana.email);
  });

  it("records transactions by name that the user then sees in the app, with balances to match", async () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["accounts", "add", "--name", "Bank", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    added(["categories", "add", "--name", "Lunch", "--kind", "expense", "--parent", "food"]);
    added(["categories", "add", "--name", "Pay", "--kind", "income"]);

    added(
      ["transactions", "add", "--type", "income", "--account", "Bank", "--amount", "100"].concat([
        "--category",
        "Pay",
        "--date",
        "2026-10-01",
      ]),
    );
    added(
      ["transactions", "add", "--type", "transfer", "--account", "bank"].concat([
        "--to-account",
        "CASH",
        "--amount",
        "30",
        "--date",
        "2026-10-02",
      ]),
    );
    const lunch = added(
      ["transactions", "add", "--type", "expense", "--account", "Cash"].concat([
        "--amount",
        "12.50",
        "--category",
        "Food/Lunch",
        "--title",
        "Lunch",
      ]),
    );

    expect(
      json(app(["transactions", "show", lunch, "--json", "type,title,amount,account,category"])),
    ).toEqual({
      type: "expense",
      title: "Lunch",
      amount: 12.5,
      account: "Cash",
      category: "Food/Lunch",
    });
    const user = await signedInAs(ana.email);
    const { data: seen } = await user.from("transaction_details").select("from_amount, title");
    expect(seen).toContainEqual({ from_amount: 1250, title: "Lunch" });
    expect(balances()).toEqual({ Cash: 17.5, Bank: 70 });
    expect(json(app(["transactions", "list", "--account", "Cash", "--json", "type"]))).toEqual([
      { type: "expense" },
      { type: "transfer" },
    ]);
  });

  it("takes as many decimals as the currency has, and no more", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["accounts", "add", "--name", "Yen", "--currency", "JPY", "--opening-amount", "1250"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    const expense = (account: string, amount: string) =>
      app(
        ["transactions", "add", "--type", "expense", "--account", account].concat([
          `--amount=${amount}`,
          "--category",
          "Food",
        ]),
      );

    const refusals = [
      expense("Cash", "12.505"),
      expense("Yen", "12.5"),
      expense("Cash", "-5"),
    ].concat([
      expense("Cash", "0"),
      expense("Cash", "12,50"),
      expense("Cash", "99999999999999999"),
    ]);

    expect(refusals.map(({ stderr }) => stderr.trim())).toEqual([
      "--amount: USD has 2 decimals, and 12.505 has more.",
      "--amount: JPY has 0 decimals, and 12.5 has more.",
      "--amount must be an amount in USD, like 12.50.",
      "--amount must be above zero.",
      "--amount must be an amount in USD, like 12.50.",
      "--amount: 99999999999999999 is more than an amount can be.",
    ]);
    expect(balances()).toEqual({ Cash: 0, Yen: 1250 });
    expect(app(["transactions", "list", "--limit", "0"]).stderr).toContain(
      "--limit must be a whole number above zero",
    );
  });

  it("puts accounts and categories in the user's private space unless told otherwise", async () => {
    const cash = json(
      app(["accounts", "add", "--name", "Cash", "--currency", "USD", "--json", "space_id,space"]),
    );

    const space = await privateSpaceOf({ client: await signedInAs(ana.email), userId: ana.userId });
    expect(cash).toEqual({ space_id: space.id, space: "Private" });
  });

  it("creates a space the user can move money into with a transfer", () => {
    const family = uniqueName("Family");
    const familyId = added(["spaces", "add", "--name", family]);
    added(["accounts", "add", "--name", "Cash", "--currency", "USD", "--opening-amount", "50"]);
    added(["accounts", "add", "--space", family, "--name", "Joint", "--currency", "USD"]);

    added(
      ["transactions", "add", "--type", "transfer", "--account", "Cash"].concat([
        "--to-account",
        "Joint",
        "--amount",
        "50",
      ]),
    );

    expect(json(app(["spaces", "list", "--json", "id,name,private"]))).toContainEqual({
      id: familyId,
      name: family,
      private: false,
    });
    expect(balances(family)).toEqual({ Joint: 50 });
    expect(balances()).toEqual({ Cash: 0 });
  });

  it("marks money moved into a shared space as a gift, and refuses one moved back out", () => {
    const family = uniqueName("Family");
    added(["spaces", "add", "--name", family]);
    added(["accounts", "add", "--name", "Cash", "--currency", "USD", "--opening-amount", "50"]);
    added(["accounts", "add", "--space", family, "--name", "Joint", "--currency", "USD"]);
    const transfer = ["transactions", "add", "--type", "transfer", "--amount", "20"];

    added(transfer.concat(["--account", "Cash", "--to-account", "Joint", "--gift", "yes"]));
    const back = app(
      transfer.concat(["--account", "Joint", "--to-account", "Cash", "--gift", "yes"]),
    );

    expect(json(app(["transactions", "list", "--space", family, "--json", "amount,gift"]))).toEqual(
      [{ amount: 20, gift: true }],
    );
    expect([back.status, back.stderr.trim()]).toEqual([
      1,
      "Only money put into a shared space can be a gift.",
    ]);
  });

  it("clears a gift when an edit stops it putting money in, unless --gift yes is passed", () => {
    const family = uniqueName("Family");
    added(["spaces", "add", "--name", family]);
    added(["accounts", "add", "--name", "Cash", "--currency", "USD", "--opening-amount", "50"]);
    added(["accounts", "add", "--name", "Wallet", "--currency", "USD"]);
    added(["accounts", "add", "--space", family, "--name", "Joint", "--currency", "USD"]);
    const gift = added(
      ["transactions", "add", "--type", "transfer", "--amount", "20", "--account", "Cash"].concat([
        "--to-account",
        "Joint",
        "--gift",
        "yes",
      ]),
    );

    const kept = app(["transactions", "update", gift, "--to-account", "Wallet", "--gift", "yes"]);
    added(["transactions", "update", gift, "--to-account", "Wallet"]);

    expect([kept.status, kept.stderr.trim()]).toEqual([
      1,
      "Only money put into a shared space can be a gift.",
    ]);
    expect(json(app(["transactions", "list", "--json", "amount,gift"]))).toContainEqual({
      amount: 20,
      gift: false,
    });
  });

  it("refuses an account more than one space has by that name, listing them", () => {
    const family = uniqueName("Family");
    added(["spaces", "add", "--name", family]);
    const mine = added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    const shared = added([
      "accounts",
      "add",
      "--space",
      family,
      "--name",
      "cash",
      "--currency",
      "USD",
    ]);

    const run = app(
      ["transactions", "add", "--type", "transfer", "--account", "Cash"].concat([
        "--to-account",
        shared,
        "--amount",
        "5",
      ]),
    );

    expect(run.status).toBe(1);
    expect(run.stderr).toContain("--account: Cash could be any of these");
    expect(run.stderr).toContain(`Cash in Private (${mine.slice(0, 8)})`);
    expect(run.stderr).toContain(`cash in ${family} (${shared.slice(0, 8)})`);
  });

  it("takes the start of an id in place of the whole of it", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    const lunch = added(
      ["transactions", "add", "--type", "expense", "--account", "Cash"].concat([
        "--amount",
        "12.50",
        "--category",
        "Food",
        "--title",
        "Lunch",
      ]),
    );
    added(["transactions", "update", lunch.slice(0, 8), "--amount", "15"]);

    expect(json(app(["transactions", "show", lunch, "--json", "amount"]))).toEqual({ amount: 15 });
    expect(app(["transactions", "show", lunch.slice(0, 7)]).stderr).toContain(
      "at least its first 8 characters",
    );
  });

  it("lists the fields --json can print, and prints just those asked for", () => {
    const fields = app(["accounts", "add", "--name", "Cash", "--currency", "USD", "--json"]);

    expect(fields.stdout.split("\n")).toEqual(expect.arrayContaining(["id", "balance", "space"]));
    expect(json(app(["accounts", "list", "--json", "name"]))).toEqual([]);
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    expect(json(app(["accounts", "list", "--json", "name,opening_date,balance"]))).toEqual([
      { name: "Cash", opening_date: null, balance: 0 },
    ]);
    expect(app(["accounts", "list", "--json", "nme"]).stderr).toContain("Unknown --json field nme");
  });

  it("prints tab-separated lines with a header row when piped", () => {
    const cash = added(
      ["accounts", "add", "--name", "Cash", "--currency", "USD"].concat([
        "--opening-amount",
        "1234.5",
      ]),
    );

    const lines = app(["accounts", "list"]).stdout.trim().split("\n");

    expect(lines).toEqual([
      "id\tspace\tname\tbalance\tarchived",
      `${cash.slice(0, 8)}\tPrivate\tCash\t1234.50 USD\tfalse`,
    ]);
  });

  it("prints only the id with --quiet, and nothing for a delete", () => {
    const run = app(["accounts", "add", "--name", "Cash", "--currency", "USD", "--quiet"]);

    expect(run.stdout).toMatch(/^[0-9a-f-]{36}\n$/);
    const deleted = app(["accounts", "delete", run.stdout.trim(), "--quiet"]);
    expect([deleted.status, deleted.stdout]).toEqual([0, ""]);
  });

  it("lends to a counterparty and lists what it still owes", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD", "--opening-amount", "50"]);
    added(["counterparties", "add", "--name", "Charlie"]);

    added(
      ["transactions", "add", "--type", "given", "--account", "Cash"].concat([
        "--counterparty",
        "charlie",
        "--amount",
        "30",
      ]),
    );
    added(
      ["transactions", "add", "--type", "received", "--account", "Cash"].concat([
        "--counterparty",
        "Charlie",
        "--amount",
        "10",
      ]),
    );

    expect(json(app(["counterparties", "list", "--json", "name,owed"]))).toEqual([
      { name: "Charlie", owed: { USD: 20 } },
    ]);
    expect(balances()).toEqual({ Cash: 30 });
  });

  it("records what a contributor chipped in, paid and was given back, and turns an income into it", () => {
    const family = uniqueName("Family");
    added(["spaces", "add", "--name", family]);
    added(["accounts", "add", "--space", family, "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--space", family, "--name", "Gifts", "--kind", "income"]);
    added(["contributors", "add", "--space", family, "--name", "Mom"]);
    const gift = added(
      ["transactions", "add", "--type", "income", "--account", "Cash", "--amount", "40"].concat([
        "--category",
        "Gifts",
      ]),
    );

    added(["transactions", "update", gift, "--type", "chipped_in", "--contributor", "Mom"]);
    added(
      [
        "transactions",
        "add",
        "--type",
        "paid_by",
        "--contributor",
        "mom",
        "--paid-in",
        "USD",
      ].concat(["--amount", "12", "--category", "Groceries", "--title", "Market"]),
    );
    added(
      ["transactions", "add", "--type", "given_back", "--account", "Cash", "--amount", "5"].concat([
        "--contributor",
        "Mom",
      ]),
    );

    expect(json(app(["contributors", "list", "--space", family, "--json", "name,put_in"]))).toEqual(
      [{ name: "Mom", put_in: { USD: 47 } }],
    );
    expect(
      json(app(["transactions", "list", "--contributor", "Mom", "--json", "type,amount,account"])),
    ).toEqual([
      { type: "given_back", amount: 5, account: "Cash" },
      { type: "paid_by", amount: 12, account: null },
      { type: "chipped_in", amount: 40, account: "Cash" },
    ]);
    expect(balances(family)).toEqual({ Cash: 35 });
  });

  it("refuses an account on what a contributor paid", () => {
    const family = uniqueName("Family");
    added(["spaces", "add", "--name", family]);
    added(["accounts", "add", "--space", family, "--name", "Cash", "--currency", "USD"]);
    added(["contributors", "add", "--space", family, "--name", "Mom"]);

    const run = app(
      [
        "transactions",
        "add",
        "--type",
        "paid_by",
        "--contributor",
        "Mom",
        "--account",
        "Cash",
      ].concat(["--paid-in", "USD", "--amount", "5", "--category", "Groceries"]),
    );

    expect([run.status, run.stderr.trim()]).toEqual([
      1,
      "What a contributor paid passes through no account: leave out --account.",
    ]);
  });

  it("pays a debt back in another currency, and changes what it took off the debt", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD", "--opening-amount", "50"]);
    added(["accounts", "add", "--name", "Euros", "--currency", "EUR"]);
    added(["counterparties", "add", "--name", "Charlie"]);
    added(
      ["transactions", "add", "--type", "given", "--account", "Cash"].concat([
        "--counterparty",
        "Charlie",
        "--amount",
        "30",
      ]),
    );

    const paidBack = added(
      ["transactions", "add", "--type", "received", "--account", "Euros"]
        .concat(["--counterparty", "Charlie", "--amount", "27", "--debt-currency", "USD"])
        .concat(["--debt-amount", "30"]),
    );
    expect(json(app(["counterparties", "list", "--json", "owed"]))).toEqual([{ owed: { USD: 0 } }]);

    const changed = json(
      app(
        ["transactions", "update", paidBack, "--debt-amount", "25"].concat([
          "--json",
          "to_amount,to_currency,debt_amount,debt_currency",
        ]),
      ),
    );

    expect(changed).toEqual({
      to_amount: 27,
      to_currency: "EUR",
      debt_amount: 25,
      debt_currency: "USD",
    });
    expect(json(app(["counterparties", "list", "--json", "owed"]))).toEqual([{ owed: { USD: 5 } }]);
    expect(balances()).toEqual({ Cash: 20, Euros: 27 });
  });

  it("changes only what an update gives, keeping the rest", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    const lunch = added(
      ["transactions", "add", "--type", "expense", "--account", "Cash"].concat([
        "--amount",
        "12.50",
        "--category",
        "Food",
        "--title",
        "Lunch",
        "--note",
        "with Bea",
      ]),
    );

    const changed = json(
      app(["transactions", "update", lunch, "--amount", "15", "--json", "amount,title,note"]),
    );

    expect(changed).toEqual({ amount: 15, title: "Lunch", note: "with Bea" });
    expect(
      json(app(["accounts", "update", "Cash", "--name", "Wallet", "--json", "name,currency"])),
    ).toEqual({ name: "Wallet", currency: "USD" });
  });

  it("deletes a transaction and brings it back", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    const lunch = added(
      ["transactions", "add", "--type", "expense", "--account", "Cash"].concat([
        "--amount",
        "12.50",
        "--category",
        "Food",
      ]),
    );

    expect(app(["transactions", "delete", lunch]).stdout).toBe(
      `Deleted transaction ${lunch.slice(0, 8)}.\n`,
    );
    expect(app(["transactions", "show", lunch]).status).toBe(1);

    expect(app(["transactions", "restore", lunch.slice(0, 8), "--quiet"]).stdout).toBe(
      `${lunch}\n`,
    );
  });

  it("moves a deleted category's transactions to the one given", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    added(["categories", "add", "--name", "Produce", "--kind", "expense"]);
    const lunch = added(
      ["transactions", "add", "--type", "expense", "--account", "Cash"].concat([
        "--amount",
        "12.50",
        "--category",
        "Food",
      ]),
    );

    app(["categories", "delete", "Food", "--move-to", "Produce"]);

    expect(json(app(["transactions", "show", lunch, "--json", "category"]))).toEqual({
      category: "Produce",
    });
  });

  it("lists archived accounts only when asked to", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);

    app(["accounts", "archive", "Cash"]);

    expect(json(app(["accounts", "list", "--json", "name"]))).toEqual([]);
    expect(json(app(["accounts", "list", "--archived", "--json", "name"]))).toEqual([
      { name: "Cash" },
    ]);
  });

  it("goes by private for the user's private space, whatever it's called", () => {
    added(["accounts", "add", "--space", "PRIVATE", "--name", "Cash", "--currency", "USD"]);

    expect(json(app(["accounts", "list", "--space", "private", "--json", "space"]))).toEqual([
      { space: "Private" },
    ]);
  });

  it("refuses a name that is also the start of another's id", () => {
    const cash = added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    const prefix = cash.slice(0, 8);
    const named = added(["accounts", "add", "--name", prefix, "--currency", "USD"]);

    const run = app(["accounts", "archive", prefix]);

    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`account: ${prefix} could be any of these`);
    expect(run.stderr).toContain(`Cash in Private (${prefix})`);
    expect(run.stderr).toContain(`${prefix} in Private (${named.slice(0, 8)})`);
  });

  it("looks a category up by its path, in the account's space and the transaction's kind", () => {
    const family = uniqueName("Family");
    added(["spaces", "add", "--name", family]);
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    added(["categories", "add", "--name", "Lunch", "--kind", "expense", "--parent", "Food"]);
    added(["categories", "add", "--space", family, "--name", "Pets", "--kind", "expense"]);
    added(["counterparties", "add", "--space", family, "--name", "Charlie"]);
    const add = (type: string, flags: string[]) =>
      app(["transactions", "add", "--type", type, "--account", "Cash", "--amount", "5", ...flags]);

    const refusals = [
      add("expense", ["--category", "Lunch"]),
      add("income", ["--category", "Food"]),
      add("expense", ["--category", "Pets"]),
      add("given", ["--counterparty", "Charlie"]),
    ];

    expect(refusals.map(({ stderr }) => stderr.trim())).toEqual([
      "--category: nothing is called Lunch, and no id starts with it.",
      "--category: nothing is called Food, and no id starts with it.",
      "--category: nothing is called Pets, and no id starts with it.",
      "--counterparty: nothing is called Charlie, and no id starts with it.",
    ]);
    expect(balances()).toEqual({ Cash: 0 });
  });

  it("takes an opening balance below zero, and a transfer's amount in each currency", () => {
    added(["accounts", "add", "--name", "Card", "--currency", "USD", "--opening-amount=-2500"]);
    added(["accounts", "add", "--name", "Euros", "--currency", "EUR"]);

    added(
      ["transactions", "add", "--type", "transfer", "--account", "Card"].concat([
        "--to-account",
        "Euros",
        "--amount",
        "11",
        "--to-amount",
        "9.5",
      ]),
    );

    expect(balances()).toEqual({ Card: -2511, Euros: 9.5 });
  });

  it("prints a table on a terminal, and one thing as its fields", () => {
    const cash = added(
      ["accounts", "add", "--name", "Cash", "--currency", "USD"].concat([
        "--opening-amount",
        "1234.5",
      ]),
    );

    expect(onTerminal(["accounts", "list"])).toEqual([
      "ID        SPACE    NAME  BALANCE      ARCHIVED",
      `${cash.slice(0, 8)}  Private  Cash  1234.50 USD  false`,
    ]);
    expect(onTerminal(["whoami"])).toEqual([
      `instance:      ${new URL(instance.supabaseUrl).host}`,
      `user_id:       ${ana.userId}`,
      `email:         ${ana.email}`,
      "display_name:  Ana",
    ]);
  });

  it("refuses --json on a delete, and prints nothing for a deleted transaction with --quiet", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    const lunch = added(
      ["transactions", "add", "--type", "expense", "--account", "Cash"].concat([
        "--amount",
        "12.50",
        "--category",
        "Food",
      ]),
    );

    const refused = app(["accounts", "delete", "Cash", "--json", "id"]);
    const deleted = app(["transactions", "delete", lunch, "--quiet"]);

    expect([refused.status, refused.stderr.trim()]).toEqual([
      1,
      "--json is for commands that print what they read or write.",
    ]);
    expect([deleted.status, deleted.stdout]).toEqual([0, ""]);
    expect(app(["transactions", "show", lunch]).status).toBe(1);
  });

  it("refuses a transfer's category", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["accounts", "add", "--name", "Bank", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);

    const run = app(
      ["transactions", "add", "--type", "transfer", "--account", "Cash"].concat([
        "--to-account",
        "Bank",
        "--amount",
        "5",
        "--category",
        "Food",
      ]),
    );

    expect(run.status).toBe(1);
    expect(run.stderr.trim()).toBe(
      "A transfer has no category: --category is for expenses, refunds, income and paid_by.",
    );
  });

  it("lists a space's categories by path, and moves one under another and back out", () => {
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    added(["categories", "add", "--name", "Tips", "--kind", "income"]);

    const moved = json(
      app(["categories", "update", "Tips", "--parent", "Food", "--json", "path,kind"]),
    );
    const listed = json(app(["categories", "list", "--kind", "expense", "--json", "path"]));
    const back = json(
      app(
        ["categories", "update", "Food/Tips", "--no-parent", "--kind", "income"].concat([
          "--json",
          "path,kind",
        ]),
      ),
    );

    expect(moved).toEqual({ path: "Food/Tips", kind: "expense" });
    expect(listed).toEqual(expect.arrayContaining([{ path: "Food" }, { path: "Food/Tips" }]));
    expect(back).toEqual({ path: "Tips", kind: "income" });
  });

  it("gives a subcategory its parent's kind, and refuses another", () => {
    added(["categories", "add", "--name", "Pay", "--kind", "income"]);

    const bonus = json(
      app(["categories", "add", "--name", "Bonus", "--parent", "Pay", "--json", "path,kind"]),
    );
    const refused = app([
      "categories",
      "add",
      "--name",
      "Gift",
      "--parent",
      "Pay",
      "--kind",
      "expense",
    ]);

    expect(bonus).toEqual({ path: "Pay/Bonus", kind: "income" });
    expect([refused.status, refused.stderr.trim()]).toEqual([
      1,
      "--kind: a subcategory is of its parent's kind, and Pay is income.",
    ]);
    expect(app(["categories", "add", "--name", "Gift"]).stderr.trim()).toBe("--kind is required.");
  });

  it("renames and deletes a counterparty, and unarchives an account", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["counterparties", "add", "--name", "Charlie"]);
    app(["accounts", "archive", "Cash"]);

    const renamed = json(
      app(["counterparties", "update", "charlie", "--name", "Charles", "--json", "name"]),
    );
    const deleted = app(["counterparties", "delete", "Charles"]);
    const unarchived = json(app(["accounts", "unarchive", "Cash", "--json", "archived"]));

    expect(renamed).toEqual({ name: "Charles" });
    expect(deleted.stdout).toMatch(/^Deleted counterparty [0-9a-f]{8}\.\n$/);
    expect(json(app(["counterparties", "list", "--json", "name"]))).toEqual([]);
    expect(unarchived).toEqual({ archived: false });
  });

  it("lists transactions by space, category and counterparty", () => {
    const family = uniqueName("Family");
    added(["spaces", "add", "--name", family]);
    added(["accounts", "add", "--name", "Cash", "--currency", "USD", "--opening-amount", "100"]);
    added(["accounts", "add", "--space", family, "--name", "Joint", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    added(["counterparties", "add", "--name", "Charlie"]);
    const add = (title: string, flags: string[]) =>
      added(["transactions", "add", "--title", title, "--amount", "5", ...flags]);
    add("Lunch", ["--type", "expense", "--account", "Cash", "--category", "Food"]);
    add("Loan", ["--type", "given", "--account", "Cash", "--counterparty", "Charlie"]);
    add("Pot", ["--type", "transfer", "--account", "Cash", "--to-account", "Joint"]);
    const titles = (flags: string[]) =>
      z
        .array(z.object({ title: z.string() }))
        .parse(json(app(["transactions", "list", ...flags, "--json", "title"])))
        .map(({ title }) => title);

    expect(titles(["--category", "Food"])).toEqual(["Lunch"]);
    expect(titles(["--counterparty", "Charlie"])).toEqual(["Loan"]);
    expect(titles(["--space", family])).toEqual(["Pot"]);
  });

  describe("adding a batch of transactions", () => {
    const row = (title: string, amount: string, category = "Food") => ({
      type: "expense",
      date: "2026-10-05",
      account: "Cash",
      amount,
      category,
      title,
      note: "Corner store",
    });
    const fileWith = (rows: unknown) => {
      const file = join(dirname(envFile), "batch.json");
      writeFileSync(file, JSON.stringify(rows));
      return file;
    };
    const titles = () =>
      z
        .array(z.object({ title: z.string() }))
        .parse(json(app(["transactions", "list", "--json", "title"])))
        .map(({ title }) => title);

    beforeEach(() => {
      added(["accounts", "add", "--name", "Cash", "--currency", "USD", "--opening-amount", "100"]);
      added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    });

    it("previews every row and the balance it leaves with --dry-run, saving nothing", () => {
      const run = app([
        "transactions",
        "add-batch",
        fileWith([row("Bread", "2.50"), row("Milk", "1.25")]),
        "--dry-run",
      ]);

      expect(run.status).toBe(0);
      expect(run.stdout).toContain("Bread");
      expect(run.stderr).toContain("Cash: 100.00 USD -> 96.25 USD");
      expect(titles()).toEqual([]);
    });

    it("saves what the preview showed, leaving that balance", () => {
      const file = fileWith([row("Bread", "2.50"), row("Milk", "1.25")]);

      expect(app(["transactions", "add-batch", file]).status).toBe(0);

      expect(titles().sort()).toEqual(["Bread", "Milk"]);
      expect(json(app(["accounts", "list", "--json", "balance"]))).toEqual([{ balance: 96.25 }]);
    });

    it("saves nothing when any row is wrong", () => {
      const file = fileWith([row("Bread", "2.50"), row("Milk", "1.25", "Nonsense")]);

      const run = app(["transactions", "add-batch", file]);

      expect(run.status).toBe(1);
      expect(run.stderr).toContain("Nonsense");
      expect(titles()).toEqual([]);
    });

    it("stops at a row already recorded, unless told it's new", () => {
      const file = fileWith([row("Bread", "2.50")]);
      app(["transactions", "add-batch", file]);

      const preview = app(
        ["transactions", "add-batch", file, "--dry-run"].concat(["--json", "title,duplicate"]),
      );
      expect(preview.status).toBe(0);
      expect(json(preview)).toEqual([{ title: "Bread", duplicate: true }]);

      const again = app(["transactions", "add-batch", file]);
      expect(again.status).toBe(1);
      expect(again.stderr).toContain("Already recorded");
      expect(titles()).toEqual(["Bread"]);

      expect(app(["transactions", "add-batch", file, "--allow-duplicates"]).status).toBe(0);
      expect(titles()).toEqual(["Bread", "Bread"]);
    });

    describe("with rows a contributor paid", () => {
      let mom = "";
      let dad = "";
      const paidBy = (title: string, amount: string, contributor = mom) => ({
        type: "expense",
        date: "2026-10-05",
        contributor,
        paid_in: "BRL",
        amount,
        category: "Groceries",
        title,
      });

      beforeEach(() => {
        mom = uniqueName("Mom");
        dad = uniqueName("Dad");
        const family = uniqueName("Family");
        added(["spaces", "add", "--name", family]);
        added(["contributors", "add", "--space", family, "--name", mom]);
        added(["contributors", "add", "--space", family, "--name", dad]);
      });

      it("saves them as what the contributor put in, next to rows on an account", () => {
        const file = fileWith([
          row("Bread", "2.50"),
          paidBy("Rice", "12"),
          paidBy("Beans", "3.50"),
        ]);

        const dry = app(["transactions", "add-batch", file, "--dry-run"]);
        expect(dry.stdout).toContain(mom);
        expect(dry.stderr).toContain("Cash: 100.00 USD -> 97.50 USD");
        expect(dry.stderr).toContain(`${mom} puts in 15.50 BRL`);

        expect(app(["transactions", "add-batch", file]).status).toBe(0);

        expect(
          json(
            app([
              "transactions",
              "list",
              "--contributor",
              mom,
              "--json",
              "type,title,amount,account",
            ]),
          ),
        ).toEqual([
          expect.objectContaining({ type: "paid_by", account: null }),
          expect.objectContaining({ type: "paid_by", account: null }),
        ]);
        expect(json(app(["contributors", "list", "--json", "name,put_in"]))).toContainEqual({
          name: mom,
          put_in: { BRL: 15.5 },
        });
        expect(json(app(["accounts", "list", "--json", "balance"]))).toEqual([{ balance: 97.5 }]);
      });

      it("matches a duplicate on day, contributor, title and amount", () => {
        app(["transactions", "add-batch", fileWith([paidBy("Rice", "12")])]);

        const other = app(
          ["transactions", "add-batch", fileWith([paidBy("Rice", "12", dad)]), "--dry-run"].concat([
            "--json",
            "title,duplicate",
          ]),
        );
        expect(json(other)).toEqual([{ title: "Rice", duplicate: false }]);

        const again = app(["transactions", "add-batch", fileWith([paidBy("Rice", "12")])]);
        expect(again.status).toBe(1);
        expect(again.stderr).toContain("Already recorded");
      });

      it.each([
        [
          () => ({ ...paidBy("Rice", "12"), account: "Cash" }),
          "give an account or a contributor, not both",
        ],
        [
          () => ({ ...paidBy("Rice", "12"), contributor: undefined }),
          "give an account or a contributor",
        ],
        [
          () => ({ ...paidBy("Rice", "12"), type: "refund" }),
          "a contributor can only have paid an expense, not a refund",
        ],
        [() => ({ ...paidBy("Rice", "12"), paid_in: undefined }), "needs paid_in"],
        [
          () => ({ ...row("Bread", "2.50"), paid_in: "BRL" }),
          "paid_in is only for a row a contributor paid",
        ],
        [() => paidBy("Rice", "12", "Nobody"), "Nobody"],
      ])("refuses a bad row, saving nothing (%#)", (bad, message) => {
        const run = app(["transactions", "add-batch", fileWith([row("Bread", "2.50"), bad()])]);

        expect(run.status).toBe(1);
        expect(run.stderr).toContain(message);
        expect(titles()).toEqual([]);
      });
    });
  });

  it("gives each category's recent distinct titles as examples", () => {
    added(["accounts", "add", "--name", "Cash", "--currency", "USD"]);
    added(["categories", "add", "--name", "Food", "--kind", "expense"]);
    added(["categories", "add", "--name", "Empty", "--kind", "expense"]);
    const add = (title: string, date: string) =>
      added(
        ["transactions", "add", "--type", "expense", "--account", "Cash"].concat([
          "--amount",
          "1",
          "--category",
          "Food",
          "--title",
          title,
          "--date",
          date,
        ]),
      );
    add("Bread", "2026-10-01");
    add("Milk", "2026-10-02");
    add("Milk", "2026-10-03");

    const rows = z
      .array(z.object({ path: z.string(), examples: z.array(z.string()) }))
      .parse(json(app(["categories", "examples", "--kind", "expense", "--json", "path,examples"])));

    expect(rows.find(({ path }) => path === "Food")?.examples).toEqual(["Milk", "Bread"]);
    expect(rows.find(({ path }) => path === "Empty")?.examples).toEqual([]);
    expect(rows.map(({ path }) => path)).not.toContain("Debts forgiven");
  });

  it("can't name a space the user isn't in", async () => {
    const owner = await existingUser("Bea");
    const ownerSpace = await privateSpaceOf({
      client: await signedInAs(owner.email),
      userId: owner.userId,
    });

    const run = app(
      ["accounts", "add", "--space", ownerSpace.id, "--name", "Mine now"].concat([
        "--currency",
        "USD",
      ]),
    );

    expect(run.stderr).toContain("--space: nothing is called");
    expect(run.status).toBe(1);
    const { data } = await (await signedInAs(owner.email)).from("accounts").select("name");
    expect(data).toEqual([]);
  });
});

function login(email: string) {
  return app(["login", "--email", email, "--password-stdin"], `${password}\n`);
}

function app(args: string[], input = "") {
  return spawnSync("node", ["cli/app.ts", ...args, "--env", envFile], {
    encoding: "utf8",
    input,
  });
}

// The output a person sees: script gives the command a terminal of its own.
function onTerminal(args: string[]): string[] {
  const command = ["node", "cli/app.ts", ...args, "--env", envFile].join(" ");
  const run = spawnSync("script", ["--quiet", "--return", "--command", command, "/dev/null"], {
    encoding: "utf8",
  });
  if (run.status !== 0) throw new Error(`pnpm app failed: ${run.stdout}`);
  return run.stdout.trimEnd().split(/\r?\n/);
}

// Runs an add or update, and gives back the id of what it wrote.
function added(args: string[]): string {
  const run = app([...args, "--quiet"]);
  if (run.status !== 0) throw new Error(`pnpm app failed: ${run.stderr}`);
  return run.stdout.trim();
}

function balances(space?: string): Record<string, number> {
  const args = ["accounts", "list", "--json", "name,balance", ...(space ? ["--space", space] : [])];
  const accounts = z
    .array(z.object({ name: z.string(), balance: z.number() }))
    .parse(json(app(args)));
  return Object.fromEntries(accounts.map((a) => [a.name, a.balance]));
}

function json(run: ReturnType<typeof app>): unknown {
  if (run.status !== 0) throw new Error(`pnpm app failed: ${run.stderr}`);
  return JSON.parse(run.stdout);
}
