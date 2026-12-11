import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { ParseArgsOptionsConfig } from "node:util";
import * as z from "zod";
import { Constants } from "../../src/supabase/database.types.ts";
import { localToday } from "../../src/format/days.ts";
import { categoryKindOf } from "../../src/transactions/transaction-tabs.ts";
import type { AppSupabase } from "../../src/supabase/client.ts";
import type { Database } from "../../src/supabase/database.ts";
import {
  addTransaction,
  deleteTransaction,
  draftOf,
  putsMoneyIn,
  restoreTransaction,
  spaceKindOf,
  type TransactionDraft,
  updateTransaction,
} from "../../src/transactions/transaction-writes.ts";
import { fail, messageOf } from "../fail.ts";
import {
  choice,
  type Commands,
  dataOf,
  day,
  noPositionals,
  onlyPositional,
  parseCommand,
  positiveWhole,
  required,
} from "./command.ts";
import {
  type Account,
  type CategoryKind,
  type Directory,
  isIdPrefix,
  loadDirectory,
  shortIdLength,
  signedInDirectory,
} from "./directory.ts";
import { formatAmount, parseAmount } from "./money.ts";
import {
  amountField,
  contextOf,
  idField,
  type Output,
  printDeleted,
  printRow,
  printRows,
  printWritten,
  type View,
  withOutput,
  withQuiet,
} from "./output.ts";

// `account` and `amount` are the side the transaction is recorded from, as the app's form shows
// it: where money left, or where it arrived for a refund, income or money received. What a
// contributor paid has no account.
const transactionView: View<Transaction> = {
  fields: [
    idField("id", (t) => t.id),
    { name: "type", json: (t, { directory }) => draftOf(t, directory.categories).type },
    { name: "date", json: (t) => t.date },
    { name: "title", json: (t) => t.title },
    { name: "note", json: (t) => t.note },
    amountField("amount", (t) => ({ minorUnits: t.amount, currency: t.currency })),
    idField("account_id", (t) => t.account_id),
    { name: "account", json: (t, { directory }) => directory.accountName(t.account_id) },
    idField("from_account_id", (t) => t.from_account_id),
    { name: "from_account", json: (t, { directory }) => directory.accountName(t.from_account_id) },
    amountField("from_amount", (t) => ({ minorUnits: t.from_amount, currency: t.from_currency })),
    { name: "from_currency", json: (t) => t.from_currency },
    idField("to_account_id", (t) => t.to_account_id),
    { name: "to_account", json: (t, { directory }) => directory.accountName(t.to_account_id) },
    amountField("to_amount", (t) => ({ minorUnits: t.to_amount, currency: t.to_currency })),
    { name: "to_currency", json: (t) => t.to_currency },
    idField("category_id", (t) => t.category_id),
    { name: "category", json: (t, { directory }) => directory.categoryPath(t.category_id) },
    idField("counterparty_id", (t) => t.counterparty_id),
    {
      name: "counterparty",
      json: (t, { directory }) => directory.counterpartyName(t.counterparty_id),
    },
    amountField("debt_amount", (t) => ({ minorUnits: t.debt_amount, currency: t.debt_currency })),
    { name: "debt_currency", json: (t) => t.debt_currency },
    idField("contributor_id", (t) => t.contributor_id),
    {
      name: "contributor",
      json: (t, { directory }) => directory.contributorName(t.contributor_id),
    },
    {
      name: "space_ids",
      json: (t) => t.space_ids,
      text: (t, { shortId }) => t.space_ids.map(shortId).join(", "),
    },
    { name: "gift", json: (t) => t.gift },
    { name: "one_sided", json: (t) => t.one_sided },
    { name: "created_at", json: (t) => t.created_at },
    { name: "created_by", json: (t) => t.created_by },
  ],
  columns: [
    "id",
    "date",
    "type",
    "amount",
    "account",
    "category",
    "to_account",
    "counterparty",
    "contributor",
    "title",
  ],
};

const batchView: View<PlannedRow & { duplicate: boolean }> = {
  fields: [
    { name: "date", json: ({ date }) => date },
    { name: "type", json: ({ type }) => type },
    amountField("amount", ({ amount, currency }) => ({ minorUnits: amount, currency })),
    { name: "account", json: ({ accountId }, { directory }) => directory.accountName(accountId) },
    {
      name: "contributor",
      json: ({ contributorId }, { directory }) => directory.contributorName(contributorId),
    },
    {
      name: "category",
      json: ({ categoryId }, { directory }) => directory.categoryPath(categoryId),
    },
    { name: "title", json: ({ title }) => title },
    { name: "note", json: ({ note }) => note },
    {
      name: "duplicate",
      json: ({ duplicate }) => duplicate,
      text: ({ duplicate }) => (duplicate ? "yes" : ""),
    },
  ],
  columns: [
    "date",
    "type",
    "amount",
    "account",
    "contributor",
    "category",
    "title",
    "note",
    "duplicate",
  ],
};

export const transactionCommands: Commands = {
  "transactions list": withOutput(transactionView, listTransactions),
  "transactions show": withOutput(transactionView, showTransaction),
  "transactions add": withOutput(transactionView, addOne, { quiet: true }),
  "transactions add-batch": withOutput(batchView, addBatch),
  "transactions update": withOutput(transactionView, changeOne, { quiet: true }),
  "transactions delete": withQuiet(deleteOne),
  "transactions restore": withOutput(transactionView, restoreOne, { quiet: true }),
};

// Newest first, as the app lists them.
async function listTransactions(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {
    space: { type: "string" },
    account: { type: "string" },
    category: { type: "string" },
    counterparty: { type: "string" },
    contributor: { type: "string" },
    from: { type: "string" },
    to: { type: "string" },
    search: { type: "string" },
    limit: { type: "string", default: "50" },
  });
  noPositionals(positionals, "transactions list [filters]");
  const limit = positiveWhole(values.limit, "--limit");
  const { supabase, directory } = await signedInDirectory(values.env);
  const space = values.space === undefined ? undefined : directory.space(values.space, "--space");
  const where = { spaceId: space?.id };
  let query = supabase.from("transaction_details").select(columns);
  if (space) query = query.contains("space_ids", [space.id]);
  if (values.account) {
    const { id } = directory.account(values.account, "--account");
    query = query.or(`from_account_id.eq.${id},to_account_id.eq.${id}`);
  }
  if (values.category) {
    query = query.eq("category_id", directory.category(values.category, "--category", where).id);
  }
  if (values.counterparty) {
    const { id } = directory.counterparty(values.counterparty, "--counterparty", where);
    query = query.eq("counterparty_id", id);
  }
  if (values.contributor) {
    const { id } = directory.contributor(values.contributor, "--contributor", where);
    query = query.eq("contributor_id", id);
  }
  if (values.from) query = query.gte("date", day(values.from, "--from"));
  if (values.to) query = query.lte("date", day(values.to, "--to"));
  if (values.search) query = query.ilike("search_text", `%${likeEscaped(values.search.trim())}%`);
  const rows = await dataOf(
    query
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit),
  );
  const transactions = rows.map((row) => withAccountSide(row, directory));
  printRows(output, transactionView, transactions, await contextFor(supabase, directory, rows));
}

async function showTransaction(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {});
  const named = onlyPositional(positionals, "transactions show <transaction>");
  const { supabase, directory } = await signedInDirectory(values.env);
  const row = await transactionNamed(supabase, directory, named);
  printRow(
    output,
    transactionView,
    withAccountSide(row, directory),
    await contextFor(supabase, directory, [row]),
  );
}

async function addOne(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, draftOptions);
  noPositionals(
    positionals,
    "transactions add --type <type> --account <account> --amount <amount> [options]",
  );
  const type = choice(
    required(values.type, "--type"),
    Constants.public.Enums.transaction_type,
    "--type",
  );
  const { supabase, userId, directory } = await signedInDirectory(values.env);
  if (type === "paid_by" && values.account !== undefined) {
    fail("What a contributor paid passes through no account: leave out --account.");
  }
  const account =
    type === "paid_by"
      ? null
      : directory.account(required(values.account, "--account"), "--account");
  const draft = draftFrom(values, directory, blankDraft(type, localToday(), account));
  const id = randomUUID();
  await addTransaction(supabase, id, draft);
  await printTransaction(output, supabase, userId, id);
}

// Every row is checked before any is saved, so a wrong name or amount in one saves nothing. What it
// prints is the same with --dry-run, which is what makes that a preview of the real thing. The
// balances and outcome go to stderr, keeping stdout the rows, as --json promises.
async function addBatch(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {
    "dry-run": { type: "boolean", default: false },
    "allow-duplicates": { type: "boolean", default: false },
  });
  const file = onlyPositional(
    positionals,
    "transactions add-batch <file.json> [--dry-run] [--allow-duplicates]",
  );
  const rows = batchRowsIn(file);
  const { supabase, directory } = await signedInDirectory(values.env);
  const planned = rows.map((row) => plannedFrom(row, directory));
  const duplicates = await duplicatesOf(supabase, directory, planned);
  const shown = planned.map((row) => ({ ...row, duplicate: duplicates.has(duplicateKey(row)) }));

  if (duplicates.size > 0 && !values["dry-run"] && !values["allow-duplicates"]) {
    fail(
      `Already recorded, so nothing was saved; pass --allow-duplicates if these are new:\n${shown
        .filter(({ duplicate }) => duplicate)
        .map(
          ({ date, title, amount, currency }) =>
            `  ${date}  ${formatAmount(amount, currency, directory.decimals(currency))}  ${title}`,
        )
        .join("\n")}`,
    );
  }
  if (!values["dry-run"]) await saveBatch(supabase, planned);

  printRows(output, batchView, shown, contextOf(directory));
  printBalances(planned, directory);
  printContributions(planned, directory);
  console.error(
    values["dry-run"] ? "Dry run: nothing was saved." : `Saved ${planned.length} transactions.`,
  );
}

function batchRowsIn(file: string): BatchRow[] {
  const parsed = batchFile.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) fail(`${file}: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

function plannedFrom(row: BatchRow, directory: Directory): PlannedRow {
  const { payer } = row;
  switch (payer.kind) {
    case "account": {
      const account = directory.account(payer.account, "account");
      const draft = draftFrom(row, directory, blankDraft(row.type, row.date, account));
      return { ...draft, currency: account.currency, accountChange: signedAmount(row.type, draft) };
    }
    case "contributor": {
      const values = { ...row, contributor: payer.contributor, "paid-in": payer.paidIn };
      const draft = draftFrom(values, directory, blankDraft("paid_by", row.date, null));
      return { ...draft, currency: payer.paidIn, accountChange: null };
    }
  }
}

function blankDraft(type: TransactionDraft["type"], date: string, account: Account | null) {
  return {
    type,
    date,
    title: "",
    note: "",
    account,
    amount: null,
    categoryId: null,
    toAccountId: null,
    toAmount: null,
    counterpartyId: null,
    debtCurrency: null,
    debtAmount: null,
    contributorId: null,
    paidIn: null,
    gift: false,
  };
}

// The same day, account (or contributor), title and amount as something already there: on rows
// entered one unit at a time, that's a receipt entered twice far more often than a second purchase.
async function duplicatesOf(supabase: AppSupabase, directory: Directory, planned: PlannedRow[]) {
  const dates = [...new Set(planned.map(({ date }) => date))];
  const existing = await dataOf(
    supabase.from("transaction_details").select(columns).in("date", dates),
  );
  const recorded = new Set(existing.map((row) => duplicateKey(draftOf(row, directory.categories))));
  return new Set(planned.map(duplicateKey).filter((key) => recorded.has(key)));
}

function duplicateKey({ date, accountId, contributorId, title, amount }: DuplicateKeyFields) {
  return JSON.stringify([date, accountId, contributorId, title, amount]);
}

async function saveBatch(supabase: AppSupabase, planned: PlannedRow[]) {
  for (const [saved, row] of planned.entries()) {
    try {
      await addTransaction(supabase, randomUUID(), row);
    } catch (error) {
      fail(
        `Saved ${saved} of ${planned.length}, then "${row.title}" failed: ${messageOf(error)}\nFix it and run the batch again with the saved rows taken out.`,
      );
    }
  }
}

function printBalances(planned: PlannedRow[], directory: Directory) {
  for (const account of directory.accounts) {
    const rows = planned.filter(({ accountId }) => accountId === account.id);
    if (rows.length === 0) continue;
    const change = rows.reduce((total, { accountChange }) => total + (accountChange ?? 0), 0);
    const decimals = directory.decimals(account.currency);
    const before = account.balance;
    console.error(
      `${account.name}: ${formatAmount(before, account.currency, decimals)} -> ${formatAmount(before + change, account.currency, decimals)}`,
    );
  }
}

function printContributions(planned: PlannedRow[], directory: Directory) {
  for (const contributor of directory.contributors) {
    const rows = planned.filter(({ contributorId }) => contributorId === contributor.id);
    const currencies = [...new Set(rows.map(({ currency }) => currency))];
    if (currencies.length === 0) continue;
    const puts = currencies.map((currency) => {
      const total = rows
        .filter((row) => row.currency === currency)
        .reduce((sum, { amount }) => sum + amount, 0);
      return formatAmount(total, currency, directory.decimals(currency));
    });
    console.error(`${contributor.name} puts in ${puts.join(", ")}`);
  }
}

function signedAmount(type: BatchRow["type"], { amount }: TransactionDraft): number {
  switch (type) {
    case "expense":
      return -amount;
    case "refund":
    case "income":
      return amount;
  }
}

// What isn't given keeps its value. Budget exclusions stay as they are.
async function changeOne(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, draftOptions);
  const named = onlyPositional(positionals, "transactions update <transaction> [options]");
  const { supabase, userId, directory } = await signedInDirectory(values.env);
  const row = await transactionNamed(supabase, directory, named);
  const current = draftOf(row, directory.categories);
  const type =
    values.type === undefined
      ? current.type
      : choice(values.type, Constants.public.Enums.transaction_type, "--type");
  const draft = draftFrom(values, directory, {
    ...current,
    type,
    account:
      type === "paid_by"
        ? null
        : values.account !== undefined
          ? directory.account(values.account, "--account")
          : current.accountId === null
            ? fail(`A ${type} needs --account.`)
            : directory.accountWithId(current.accountId),
    amount: current.amount,
  });
  await updateTransaction(supabase, row.id, draft);
  await printTransaction(output, supabase, userId, row.id);
}

// Amounts are in the currency of the account, the other account or the debt they're for, and
// categories, counterparties and contributors are looked up in the account's space. What a
// contributor paid has no account: its amount is in --paid-in, and its category is looked up in
// the contributor's space.
function draftFrom(
  values: DraftValues,
  directory: Directory,
  base: Omit<TransactionDraft, "accountId" | "amount"> & {
    account: Account | null;
    amount: number | null;
  },
): TransactionDraft {
  const { account, type } = base;
  const contributor =
    values.contributor === undefined
      ? null
      : directory.contributor(values.contributor, "--contributor", {
          spaceId: account?.space_id,
        });
  const contributorId = contributor?.id ?? base.contributorId;
  const contributorSpace =
    contributorId === null
      ? undefined
      : directory.contributors.find(({ id }) => id === contributorId)?.space_id;
  const inSpace = { spaceId: account?.space_id ?? required(contributorSpace, "--contributor") };
  const paidIn = type === "paid_by" ? (values["paid-in"] ?? base.paidIn) : null;
  const amountCurrency = account?.currency ?? required(paidIn ?? undefined, "--paid-in");
  const currencyOf = (code: string) => ({ code, decimals: directory.decimals(code) });
  const toAccount =
    values["to-account"] === undefined
      ? null
      : directory.account(values["to-account"], "--to-account");
  const toAccountId = toAccount?.id ?? base.toAccountId;
  const toAccountCurrency =
    toAccountId === null ? undefined : directory.accountWithId(toAccountId).currency;
  const debtCurrency =
    values["debt-currency"] === undefined ? base.debtCurrency : values["debt-currency"];
  const gift =
    values.gift === undefined ? base.gift : choice(values.gift, ["yes", "no"], "--gift") === "yes";
  const draft: TransactionDraft = {
    type,
    date: values.date === undefined ? base.date : day(values.date, "--date"),
    title: values.title ?? base.title,
    note: values.note ?? base.note,
    accountId: account?.id ?? null,
    amount:
      values.amount === undefined
        ? required(base.amount ?? undefined, "--amount")
        : parseAmount(values.amount, "--amount", currencyOf(amountCurrency)),
    categoryId:
      values.category === undefined
        ? base.categoryId
        : directory.category(values.category, "--category", {
            ...inSpace,
            kind: categoryKindFor(type),
          }).id,
    toAccountId,
    toAmount:
      values["to-amount"] === undefined
        ? base.toAmount
        : parseAmount(
            values["to-amount"],
            "--to-amount",
            currencyOf(required(toAccountCurrency, "--to-account")),
          ),
    counterpartyId:
      values.counterparty === undefined
        ? base.counterpartyId
        : directory.counterparty(values.counterparty, "--counterparty", inSpace).id,
    debtCurrency,
    debtAmount:
      values["debt-amount"] === undefined
        ? base.debtAmount
        : parseAmount(
            values["debt-amount"],
            "--debt-amount",
            currencyOf(required(debtCurrency ?? undefined, "--debt-currency")),
          ),
    contributorId,
    paidIn,
    gift,
  };
  if (gift && !putsMoneyIn(type, transferSides(draft, directory))) {
    if (values.gift !== undefined) fail("Only money put into a shared space can be a gift.");
    draft.gift = false;
  }
  // Without a currency of its own, the debt is in the account's, and moves by the amount.
  if (draft.debtAmount !== null && draft.debtCurrency === null) {
    fail("--debt-amount needs --debt-currency.");
  }
  return draft;
}

function transferSides({ accountId, toAccountId }: TransactionDraft, directory: Directory) {
  const kindOf = (id: string | null) =>
    spaceKindOf(id === null ? undefined : directory.accountWithId(id).space_id, directory.spaces);
  return { from: kindOf(accountId), to: kindOf(toAccountId) };
}

function categoryKindFor(type: TransactionDraft["type"]): CategoryKind {
  const kind = categoryKindOf(type);
  return (
    kind ??
    fail(`A ${type} has no category: --category is for expenses, refunds, income and paid_by.`)
  );
}

async function deleteOne(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {});
  const named = onlyPositional(positionals, "transactions delete <transaction>");
  const { supabase, directory } = await signedInDirectory(values.env);
  const row = await transactionNamed(supabase, directory, named);
  const { shortId } = await contextFor(supabase, directory, [row]);
  await deleteTransaction(supabase, row.id);
  printDeleted(output, "transaction", shortId(row.id));
}

async function restoreOne(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {});
  const named = onlyPositional(positionals, "transactions restore <transaction>");
  const { supabase, userId } = await signedInDirectory(values.env);
  const id = await deletedTransactionNamed(supabase, named);
  await restoreTransaction(supabase, id);
  await printTransaction(output, supabase, userId, id);
}

async function printTransaction(output: Output, supabase: AppSupabase, userId: string, id: string) {
  const directory = await loadDirectory(supabase, userId);
  const row = await transactionNamed(supabase, directory, id);
  printWritten(
    output,
    transactionView,
    withAccountSide(row, directory),
    await contextFor(supabase, directory, [row]),
  );
}

// A transaction has no name: it goes by its id, or the start of it.
async function transactionNamed(
  supabase: AppSupabase,
  directory: Directory,
  text: string,
): Promise<TransactionRow> {
  const range = idRange(text, "transaction");
  const matches = await dataOf(
    supabase
      .from("transaction_details")
      .select(columns)
      .gte("id", range.from)
      .lte("id", range.to)
      .limit(10),
  );
  const [only, ...others] = matches;
  if (!only) fail(`No transaction ${text} that you can see.`);
  if (others.length > 0) {
    const context = await contextFor(supabase, directory, matches);
    fail(
      `transaction: ${text} could be any of these; give more of its id:\n${matches.map((t) => `  ${context.shortId(t.id)}  ${t.date}  ${t.title ?? ""}`).join("\n")}`,
    );
  }
  return only;
}

// A deleted transaction is gone from every list; the activity record keeps its id.
async function deletedTransactionNamed(supabase: AppSupabase, text: string): Promise<string> {
  const range = idRange(text, "transaction");
  const deletions = await dataOf(
    supabase
      .from("activity")
      .select("row_id")
      .eq("table_name", "transactions")
      .eq("action", "delete")
      .gte("row_id", range.from)
      .lte("row_id", range.to)
      .limit(10),
  );
  const ids = [...new Set(deletions.map(({ row_id }) => row_id))];
  const [only, ...others] = ids;
  if (!only) fail(`No deleted transaction ${text} that you can see.`);
  if (others.length > 0) {
    fail(`transaction: ${text} could be any of these; give more of its id:\n  ${ids.join("\n  ")}`);
  }
  return only;
}

// Every id that starts with the text: uuids compare in their written order.
function idRange(text: string, flag: string): { from: string; to: string } {
  const hex = text.toLowerCase().replaceAll("-", "");
  const from = uuidOf(hex.padEnd(32, "0"));
  if (!isIdPrefix(text) || hex.length > 32 || !from.startsWith(text.toLowerCase())) {
    fail(`${flag}: give its id, or at least its first ${shortIdLength} characters.`);
  }
  return { from, to: uuidOf(hex.padEnd(32, "f")) };
}

function uuidOf(hex: string): string {
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

// A short id is unique among every transaction, not just those shown: only the ones sharing a
// shown one's first characters can make it longer.
async function contextFor(supabase: AppSupabase, directory: Directory, rows: { id: string }[]) {
  const neighbours: string[] = [];
  for (let start = 0; start < rows.length; start += rangesPerRequest) {
    const ranges = rows.slice(start, start + rangesPerRequest).map(({ id }) => {
      const { from, to } = idRange(id.slice(0, shortIdLength), "id");
      return `and(id.gte.${from},id.lte.${to})`;
    });
    const found = await dataOf(supabase.from("transactions").select("id").or(ranges.join(",")));
    neighbours.push(...found.map(({ id }) => id));
  }
  return contextOf(directory, neighbours);
}

function withAccountSide(row: TransactionRow, directory: Directory): Transaction {
  const draft = draftOf(row, directory.categories);
  const { accountId } = draft;
  return {
    ...row,
    account_id: accountId,
    amount: draft.amount,
    currency:
      accountId === null
        ? required(draft.paidIn ?? undefined, "paid_in")
        : directory.accountWithId(accountId).currency,
  };
}

function likeEscaped(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// Each range goes in the request's URL, which has to stay within what the server takes.
const rangesPerRequest = 25;

const columns =
  "id, type, date, title, note, from_account_id, from_amount, from_currency, to_account_id, to_amount, to_currency, category_id, counterparty_id, debt_amount, debt_currency, contributor_id, contributor_amount, contributor_currency, gift, space_ids, one_sided, created_at, created_by";

const draftOptions = {
  type: { type: "string" },
  date: { type: "string" },
  title: { type: "string" },
  note: { type: "string" },
  account: { type: "string" },
  amount: { type: "string" },
  category: { type: "string" },
  "to-account": { type: "string" },
  "to-amount": { type: "string" },
  counterparty: { type: "string" },
  "debt-currency": { type: "string" },
  "debt-amount": { type: "string" },
  contributor: { type: "string" },
  "paid-in": { type: "string" },
  gift: { type: "string" },
} satisfies ParseArgsOptionsConfig;

type DraftValues = { [Option in keyof typeof draftOptions]?: string };

const batchRow = z
  .strictObject({
    type: z.enum(["expense", "refund", "income"]),
    date: z.iso.date(),
    account: z.string().optional(),
    contributor: z.string().optional(),
    paid_in: z.string().optional(),
    amount: z.string(),
    category: z.string(),
    title: z.string(),
    note: z.string().optional(),
  })
  .transform(({ account, contributor, paid_in, ...row }, ctx) => {
    const reject = (message: string) => {
      ctx.issues.push({ code: "custom", message, input: row });
      return z.NEVER;
    };
    if (account !== undefined && contributor !== undefined) {
      return reject("give an account or a contributor, not both");
    }
    if (account !== undefined) {
      if (paid_in !== undefined) return reject("paid_in is only for a row a contributor paid");
      const payer: Payer = { kind: "account", account };
      return { ...row, payer };
    }
    if (contributor === undefined) return reject("give an account or a contributor");
    if (row.type !== "expense") {
      return reject(`a contributor can only have paid an expense, not a ${row.type}`);
    }
    if (paid_in === undefined) return reject("a row a contributor paid needs paid_in");
    const payer: Payer = { kind: "contributor", contributor, paidIn: paid_in };
    return { ...row, payer };
  });

export const batchFile = z.array(batchRow);

type Payer =
  | { kind: "account"; account: string }
  | { kind: "contributor"; contributor: string; paidIn: string };

type BatchRow = z.infer<typeof batchRow>;

type PlannedRow = TransactionDraft & { currency: string; accountChange: number | null };

type DuplicateKeyFields = Pick<
  TransactionDraft,
  "date" | "accountId" | "contributorId" | "title" | "amount"
>;

type TransactionRow = Pick<
  Database["public"]["Views"]["transaction_details"]["Row"],
  | "id"
  | "type"
  | "date"
  | "title"
  | "note"
  | "from_account_id"
  | "from_amount"
  | "from_currency"
  | "to_account_id"
  | "to_amount"
  | "to_currency"
  | "category_id"
  | "counterparty_id"
  | "debt_amount"
  | "debt_currency"
  | "contributor_id"
  | "contributor_amount"
  | "contributor_currency"
  | "gift"
  | "space_ids"
  | "one_sided"
  | "created_at"
  | "created_by"
>;

type Transaction = TransactionRow & {
  account_id: string | null;
  amount: number;
  currency: string;
};
