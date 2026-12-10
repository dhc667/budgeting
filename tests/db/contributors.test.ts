import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../../src/supabase/database.ts";
import {
  createSpace,
  privateSpaceOf,
  signedInUser,
  sql,
  type SignedInUser as User,
  uniqueName,
} from "../support/local-instance.ts";
import { today } from "../support/dates.ts";

afterAll(() => sql.end());

let ana: User;
let ben: User;
let familyId: string;
let checking: string;
let groceries: string;
let mom: string;

beforeEach(async () => {
  [ana, ben] = await Promise.all([signedInUser("Ana"), signedInUser("Ben")]);
  familyId = await createSpace(ana, uniqueName("Family"), []);
  checking = await addAccount(ana, familyId, "Checking");
  groceries = await categoryIn(ana, familyId, "Groceries");
  mom = await addContributor(ana, familyId, "  Mom  ");
});

describe("money chipped in or given back", () => {
  it("chips money from a contributor into an account", async () => {
    const id = await addTransaction(ana, chippedIn({ amount: 2_500 }));

    expect(await balanceOf(ana, checking)).toBe(12_500);
    expect(await detailsOf(ana, id)).toMatchObject({
      type: "chipped_in",
      from_account_id: null,
      to_account_id: checking,
      to_amount: 2_500,
      category_id: null,
      contributor_id: mom,
      contributor_amount: 2_500,
      contributor_currency: "USD",
    });
  });

  it("gives money back out of an account to a contributor", async () => {
    const id = await addTransaction(
      ana,
      chippedIn({ transaction_type: "given_back", amount: 400 }),
    );

    expect(await balanceOf(ana, checking)).toBe(9_600);
    expect(await detailsOf(ana, id)).toMatchObject({
      type: "given_back",
      from_account_id: checking,
      from_amount: 400,
      to_account_id: null,
      contributor_id: mom,
    });
  });

  it("refuses a contributor from another space than the account's", async () => {
    const otherFamily = await createSpace(ana, uniqueName("Other"), []);
    const aunt = await addContributor(ana, otherFamily, "Aunt");

    const { error } = await ana.client.rpc("add_transaction", chippedIn({ contributor: aunt }));

    expect(error?.message).toBe(
      "money chipped in or given back uses an account and a contributor from the same space",
    );
  });

  it("refuses a counterparty in place of a contributor", async () => {
    const { data: charlie } = await ana.client.rpc("create_counterparty", {
      space: familyId,
      counterparty_name: "Charlie",
      counterparty_color: "red",
    });

    const { error } = await ana.client.rpc("add_transaction", chippedIn({ contributor: charlie }));

    expect(error?.message).toBe("no such contributor in your spaces");
  });
});

describe("what a contributor paid", () => {
  it("is spent in a category without passing through an account", async () => {
    const id = await addTransaction(ana, paidBy({ amount: 3_000, paid_in: "EUR" }));

    expect(await balanceOf(ana, checking)).toBe(10_000);
    expect(await detailsOf(ana, id)).toMatchObject({
      type: "paid_by",
      from_account_id: null,
      to_account_id: null,
      category_id: groceries,
      contributor_id: mom,
      contributor_amount: 3_000,
      contributor_currency: "EUR",
    });
  });

  it("turns into an expense from an account when it's changed", async () => {
    const id = await addTransaction(ana, paidBy());

    const { error } = await ana.client.rpc(
      "update_transaction",
      paidBy({
        transaction_id: id,
        transaction_type: "expense",
        account: checking,
        contributor: null,
        paid_in: null,
      }),
    );

    expect(error).toBeNull();
    expect(await balanceOf(ana, checking)).toBe(9_000);
    expect(await detailsOf(ana, id)).toMatchObject({
      type: "expense",
      from_account_id: checking,
      contributor_id: null,
    });
  });

  it("refuses an account, or no currency", async () => {
    const withAccount = await ana.client.rpc("add_transaction", paidBy({ account: checking }));
    const withoutCurrency = await ana.client.rpc("add_transaction", paidBy({ paid_in: null }));

    expect(withAccount.error?.message).toBe("what a contributor paid passes through no account");
    expect(withoutCurrency.error?.message).toBe(
      "what a contributor paid needs the currency it was paid in",
    );
  });

  it("goes only to an expense category of the contributor's space", async () => {
    const salary = await categoryIn(ana, familyId, "Salary");
    const elsewhere = await categoryIn(ana, (await privateSpaceOf(ana)).id, "Groceries");

    const income = await ana.client.rpc("add_transaction", paidBy({ category: salary }));
    const otherSpace = await ana.client.rpc("add_transaction", paidBy({ category: elsewhere }));

    const refusal = "what a contributor paid goes to an expense category of their space";
    expect(income.error?.message).toBe(refusal);
    expect(otherSpace.error?.message).toBe(refusal);
  });
});

describe("restoring what a contributor chipped in or paid", () => {
  it("brings it back to its contributor", async () => {
    const id = await addTransaction(ana, paidBy());
    await ana.client.rpc("delete_transaction", { transaction_id: id });

    const { error } = await ana.client.rpc("restore_transaction", { transaction_id: id });

    expect(error).toBeNull();
    expect(await detailsOf(ana, id)).toMatchObject({ type: "paid_by", contributor_id: mom });
  });

  it("refuses once its contributor has been deleted", async () => {
    const id = await addTransaction(ana, chippedIn());
    await ana.client.rpc("delete_transaction", { transaction_id: id });
    await ana.client.rpc("delete_contributor", { contributor_id: mom });

    const { error } = await ana.client.rpc("restore_transaction", { transaction_id: id });

    expect(error).toMatchObject({
      message: "its contributor was deleted",
      details: "contributor_deleted",
    });
  });
});

describe("contributors", () => {
  it("are added only by a member of the space", async () => {
    const { error } = await ben.client.rpc("create_contributor", {
      space: familyId,
      contributor_name: "Grandpa",
      contributor_color: "red",
    });

    expect(error?.message).toBe("only a member of a space can add contributors to it");
  });

  it("are added only to a shared space", async () => {
    const { error } = await ana.client.rpc("create_contributor", {
      space: (await privateSpaceOf(ana)).id,
      contributor_name: "Grandpa",
      contributor_color: "red",
    });

    expect(error?.message).toBe("only a shared space has contributors");
  });

  it("are saved once when sent again with the same id", async () => {
    const id = crypto.randomUUID();
    const args: Database["public"]["Functions"]["create_contributor"]["Args"] = {
      space: familyId,
      contributor_name: "Grandpa",
      contributor_color: "red",
      contributor_id: id,
    };

    const first = await ana.client.rpc("create_contributor", args);
    const again = await ana.client.rpc("create_contributor", args);

    expect([first.data, again.data]).toEqual([id, id]);
    const { data } = await ana.client.from("ledger_accounts").select("id").eq("name", "Grandpa");
    expect(data).toEqual([{ id }]);
  });

  it("are renamed and recolored", async () => {
    const { error } = await ana.client.rpc("update_contributor", {
      contributor_id: mom,
      contributor_name: "Mother",
      contributor_color: "green",
    });

    expect(error).toBeNull();
    expect(await ledgerAccount(ana, mom)).toMatchObject({
      kind: "contributor",
      name: "Mother",
      color: "green",
    });
  });

  it("each have a name no other in their space has, whatever its case or spacing", async () => {
    await addContributor(ana, familyId, "Aunt  Rosa");
    const otherFamily = await createSpace(ana, uniqueName("Other"), []);

    const added = await ana.client.rpc("create_contributor", {
      space: familyId,
      contributor_name: "aunt rosa",
      contributor_color: "red",
    });
    const renamed = await ana.client.rpc("update_contributor", {
      contributor_id: mom,
      contributor_name: " AUNT ROSA ",
      contributor_color: "red",
    });
    const elsewhere = await ana.client.rpc("create_contributor", {
      space: otherFamily,
      contributor_name: "Aunt Rosa",
      contributor_color: "red",
    });

    expect(added.error?.code).toBe("23505");
    expect(renamed.error?.code).toBe("23505");
    expect(elsewhere.error).toBeNull();
  });

  it("can have a counterparty's or an account's name", async () => {
    await ana.client.rpc("create_counterparty", {
      space: familyId,
      counterparty_name: "Rosa",
      counterparty_color: "red",
    });

    await expect(addContributor(ana, familyId, "Rosa")).resolves.toBeTruthy();
    await expect(addContributor(ana, familyId, "Checking")).resolves.toBeTruthy();
  });

  it("are deleted only while no transaction uses them", async () => {
    const grandpa = await addContributor(ana, familyId, "Grandpa");
    await addTransaction(ana, chippedIn());

    const used = await ana.client.rpc("delete_contributor", { contributor_id: mom });
    const unused = await ana.client.rpc("delete_contributor", { contributor_id: grandpa });

    expect(used.error?.message).toBe("a contributor with transactions can't be deleted");
    expect(unused.error).toBeNull();
    expect(await ledgerAccount(ana, grandpa)).toBeNull();
  });

  it("are out of reach of anyone outside their space", async () => {
    const { error } = await ben.client.rpc("update_contributor", {
      contributor_id: mom,
      contributor_name: "Mine",
      contributor_color: "red",
    });

    expect(error?.message).toBe("no such contributor in your spaces");
    expect(await ledgerAccount(ben, mom)).toBeNull();
  });
});

type TransactionArgs = Database["public"]["Functions"]["add_transaction"]["Args"];

function chippedIn(overrides: Partial<TransactionArgs> = {}): TransactionArgs {
  return {
    transaction_id: crypto.randomUUID(),
    transaction_type: "chipped_in",
    transaction_date: today(),
    title: null,
    note: null,
    account: checking,
    amount: 1_000,
    category: null,
    to_account: null,
    to_amount: null,
    contributor: mom,
    ...overrides,
  };
}

function paidBy(overrides: Partial<TransactionArgs> = {}): TransactionArgs {
  return chippedIn({
    transaction_type: "paid_by",
    account: null,
    category: groceries,
    paid_in: "USD",
    ...overrides,
  });
}

async function addTransaction(user: User, args: TransactionArgs): Promise<string> {
  const { error } = await user.client.rpc("add_transaction", args);
  if (error) throw error;
  return args.transaction_id;
}

async function addAccount(user: User, spaceId: string, name: string): Promise<string> {
  const { data, error } = await user.client.rpc("create_account", {
    space: spaceId,
    account_name: name,
    account_currency: "USD",
    account_color: "blue",
    opening_amount: 10_000,
    opening_date: today(),
  });
  if (error) throw error;
  return data;
}

async function addContributor(user: User, spaceId: string, name: string): Promise<string> {
  const { data, error } = await user.client.rpc("create_contributor", {
    space: spaceId,
    contributor_name: name,
    contributor_color: "blue",
  });
  if (error) throw error;
  return data;
}

// Starter categories: each name appears once per kind.
async function categoryIn(user: User, spaceId: string, name: string): Promise<string> {
  const { data, error } = await user.client
    .from("categories")
    .select("id")
    .eq("space_id", spaceId)
    .eq("name", name)
    .single();
  if (error) throw error;
  return data.id;
}

async function ledgerAccount(user: User, id: string) {
  const { data, error } = await user.client
    .from("ledger_accounts")
    .select("kind, name, color")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function balanceOf(user: User, accountId: string): Promise<number> {
  const { data, error } = await user.client
    .from("accounts")
    .select("balance")
    .eq("id", accountId)
    .single();
  if (error) throw error;
  return data.balance;
}

async function detailsOf(user: User, transactionId: string) {
  const { data, error } = await user.client
    .from("transaction_details")
    .select("*")
    .eq("id", transactionId)
    .single();
  if (error) throw error;
  return data;
}
