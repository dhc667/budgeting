import { Constants } from "../../src/supabase/database.types.ts";
import {
  createContributor,
  deleteContributor,
  updateContributor,
} from "../../src/contributors/contributor-writes.ts";
import { type ContributorTotals, totalsOf } from "../../src/contributors/contributor-totals.ts";
import type { AppSupabase } from "../../src/supabase/client.ts";
import { defined } from "../defined.ts";
import {
  choice,
  type Commands,
  dataOf,
  noPositionals,
  onlyPositional,
  parseCommand,
  required,
} from "./command.ts";
import { type Contributor, loadDirectory, signedInDirectory } from "./directory.ts";
import { formatAmount, wholeUnits } from "./money.ts";
import {
  contextOf,
  idField,
  type Output,
  printDeleted,
  printRows,
  printWritten,
  type View,
  withOutput,
  withQuiet,
} from "./output.ts";

// What they have put in per currency: chipped in and paid, less what was given back.
const contributorView: View<ContributorPuttingIn> = {
  fields: [
    idField("id", (contributor) => contributor.id),
    idField("space_id", (contributor) => contributor.space_id),
    {
      name: "space",
      json: (contributor, { directory }) => directory.spaceName(contributor.space_id),
    },
    { name: "name", json: (contributor) => contributor.name },
    { name: "color", json: (contributor) => contributor.color },
    {
      name: "put_in",
      json: (contributor, { directory }) =>
        Object.fromEntries(
          contributor.putIn.map(({ currency, putIn }) => [
            currency,
            wholeUnits(putIn, directory.decimals(currency)),
          ]),
        ),
      text: (contributor, { directory }) =>
        contributor.putIn
          .map(({ currency, putIn }) => formatAmount(putIn, currency, directory.decimals(currency)))
          .join(", "),
    },
  ],
  columns: ["id", "space", "name", "put_in"],
};

export const contributorCommands: Commands = {
  "contributors list": withOutput(contributorView, listContributors),
  "contributors add": withOutput(contributorView, addContributor, { quiet: true }),
  "contributors update": withOutput(contributorView, changeContributor, { quiet: true }),
  "contributors delete": withQuiet(removeContributor),
};

async function listContributors(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, { space: { type: "string" } });
  noPositionals(positionals, "contributors list [--space <space>]");
  const { supabase, directory } = await signedInDirectory(values.env);
  const space = values.space === undefined ? undefined : directory.space(values.space, "--space");
  const contributors = directory.contributors.filter(
    ({ space_id }) => space === undefined || space_id === space.id,
  );
  printRows(output, contributorView, await withPutIn(supabase, contributors), contextOf(directory));
}

async function addContributor(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {
    space: { type: "string" },
    name: { type: "string" },
    color: { type: "string" },
  });
  noPositionals(positionals, "contributors add --space <space> --name <name> [--color <color>]");
  const { supabase, userId, directory } = await signedInDirectory(values.env);
  const space = directory.space(required(values.space, "--space"), "--space");
  const id = await createContributor(supabase, space.id, {
    name: required(values.name, "--name"),
    color:
      values.color === undefined
        ? "slate"
        : choice(values.color, Constants.public.Enums.color, "--color"),
  });
  await printContributor(output, supabase, userId, id);
}

// What isn't given keeps its value.
async function changeContributor(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {
    name: { type: "string" },
    color: { type: "string" },
  });
  const named = onlyPositional(
    positionals,
    "contributors update <contributor> [--name <name>] [--color <color>]",
  );
  const { supabase, userId, directory } = await signedInDirectory(values.env);
  const current = directory.contributor(named, "contributor");
  await updateContributor(supabase, current.id, {
    name: values.name ?? current.name,
    color:
      values.color === undefined
        ? current.color
        : choice(values.color, Constants.public.Enums.color, "--color"),
  });
  await printContributor(output, supabase, userId, current.id);
}

async function removeContributor(argv: string[], output: Output) {
  const { values, positionals } = parseCommand(argv, {});
  const named = onlyPositional(positionals, "contributors delete <contributor>");
  const { supabase, directory } = await signedInDirectory(values.env);
  const { id } = directory.contributor(named, "contributor");
  await deleteContributor(supabase, id);
  printDeleted(output, "contributor", directory.shortId(id));
}

async function printContributor(output: Output, supabase: AppSupabase, userId: string, id: string) {
  const directory = await loadDirectory(supabase, userId);
  const [contributor] = await withPutIn(supabase, [directory.contributor(id, "id")]);
  printWritten(output, contributorView, defined(contributor), contextOf(directory));
}

async function withPutIn(
  supabase: AppSupabase,
  contributors: Contributor[],
): Promise<ContributorPuttingIn[]> {
  const postings = await dataOf(
    supabase
      .from("postings")
      .select("*")
      .in(
        "ledger_account_id",
        contributors.map(({ id }) => id),
      ),
  );
  const paidFor = await transactionsWithCategories(supabase, postings);
  return contributors.map((contributor) => ({
    ...contributor,
    putIn: totalsOf(
      postings.filter(({ ledger_account_id }) => ledger_account_id === contributor.id),
      paidFor,
    ),
  }));
}

async function transactionsWithCategories(
  supabase: AppSupabase,
  postings: { transaction_id: string }[],
): Promise<Set<string>> {
  const categorized = await dataOf(
    supabase
      .from("postings")
      .select("transaction_id, ledger_accounts!inner(kind)")
      .eq("ledger_accounts.kind", "expense")
      .in(
        "transaction_id",
        postings.map(({ transaction_id }) => transaction_id),
      ),
  );
  return new Set(categorized.map(({ transaction_id }) => transaction_id));
}

type ContributorPuttingIn = Contributor & { putIn: ContributorTotals[] };
