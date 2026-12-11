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
let joint: string;
let anaCash: string;
let mom: string;

beforeEach(async () => {
  [ana, ben] = await Promise.all([signedInUser("Ana"), signedInUser("Ben")]);
  familyId = await createSpace(ana, uniqueName("Family"), [ben]);
  joint = await addAccount(ana, familyId, "Joint");
  anaCash = await addAccount(ana, (await privateSpaceOf(ana)).id, "Cash");
  mom = await addContributor(ana, familyId, "Mom");
});

describe("whose private space money came from", () => {
  it("tells the other members of a shared space whose private space a transfer came from", async () => {
    const id = await addTransaction(ana, transactionArgs({ account: anaCash, to_account: joint }));

    expect(await rowSeenBy(ben, id)).toMatchObject({ private_owner: ana.userId });
  });

  it("names no one for a transfer between shared spaces", async () => {
    const tripId = await createSpace(ana, uniqueName("Trip"), [ben]);
    const tripFund = await addAccount(ana, tripId, "Trip fund");

    const id = await addTransaction(ana, transactionArgs({ account: tripFund, to_account: joint }));

    expect(await rowSeenBy(ben, id)).toMatchObject({ private_owner: null });
  });

  it("follows a transfer moved to another account", async () => {
    const tripId = await createSpace(ana, uniqueName("Trip"), [ben]);
    const tripFund = await addAccount(ana, tripId, "Trip fund");
    const id = await addTransaction(ana, transactionArgs({ account: anaCash, to_account: joint }));

    await updateTransaction(
      ana,
      transactionArgs({ transaction_id: id, account: tripFund, to_account: joint }),
    );

    expect(await rowSeenBy(ben, id)).toMatchObject({ private_owner: null });
  });
});

describe("gifts", () => {
  it("keeps a gift through an edit, a deletion and a restore", async () => {
    const id = await addTransaction(
      ana,
      transactionArgs({ account: anaCash, to_account: joint, gift: true }),
    );
    expect(await detailsOf(ana, id)).toMatchObject({ gift: true });

    await updateTransaction(
      ana,
      transactionArgs({ transaction_id: id, account: anaCash, to_account: joint }),
    );
    expect(await detailsOf(ana, id)).toMatchObject({ gift: false });

    await updateTransaction(
      ana,
      transactionArgs({ transaction_id: id, account: anaCash, to_account: joint, gift: true }),
    );
    await rpc(ana.client.rpc("delete_transaction", { transaction_id: id }));
    await rpc(ana.client.rpc("restore_transaction", { transaction_id: id }));
    expect(await detailsOf(ana, id)).toMatchObject({ gift: true });
  });

  it("takes what a contributor chipped in or paid for as a gift", async () => {
    const groceries = await categoryIn(ana, familyId, "Groceries");

    const chipped = await addTransaction(
      ana,
      transactionArgs({
        transaction_type: "chipped_in",
        account: joint,
        contributor: mom,
        gift: true,
      }),
    );
    const paid = await addTransaction(
      ana,
      transactionArgs({
        transaction_type: "paid_by",
        account: null,
        category: groceries,
        contributor: mom,
        paid_in: "USD",
        gift: true,
      }),
    );

    expect(await detailsOf(ana, chipped)).toMatchObject({ gift: true });
    expect(await detailsOf(ana, paid)).toMatchObject({ gift: true });
  });

  it("refuses a gift of anything but money put in", async () => {
    const groceries = await categoryIn(ana, familyId, "Groceries");

    const expense = await ana.client.rpc(
      "add_transaction",
      transactionArgs({
        transaction_type: "expense",
        account: joint,
        category: groceries,
        gift: true,
      }),
    );
    const givenBack = await ana.client.rpc(
      "add_transaction",
      transactionArgs({
        transaction_type: "given_back",
        account: joint,
        contributor: mom,
        gift: true,
      }),
    );

    expect(expense.error?.message).toBe("only money put in can be a gift");
    expect(givenBack.error?.message).toBe("only money put in can be a gift");
  });

  it("refuses a gift transfer that does not go from a private space to a shared one", async () => {
    const tripId = await createSpace(ana, uniqueName("Trip"), [ben]);
    const tripFund = await addAccount(ana, tripId, "Trip fund");
    const ownedByAna = await addTransaction(
      ana,
      transactionArgs({ account: anaCash, to_account: joint }),
    );

    for (const [from, to] of [
      [joint, anaCash],
      [joint, tripFund],
    ]) {
      const added = await ana.client.rpc(
        "add_transaction",
        transactionArgs({ account: from, to_account: to, gift: true }),
      );
      const updated = await ana.client.rpc(
        "update_transaction",
        transactionArgs({ transaction_id: ownedByAna, account: from, to_account: to, gift: true }),
      );

      expect(added.error?.message).toBe("only money put in can be a gift");
      expect(updated.error?.message).toBe("only money put in can be a gift");
    }
  });
});

describe("recurring gifts", () => {
  it("records every occurrence of a recurring private to shared transfer as a gift", async () => {
    const id = await createRule(ana, { record_first: true, gift: true });

    await rpc(ana.client.rpc("record_recurring_transaction", recording(id)));

    const gifts = await giftsFrom(ana, anaCash);
    expect(gifts).toEqual([true, true]);
  });

  it("records a recurring transfer that is not a gift as one that is not", async () => {
    const id = await createRule(ana, { record_first: true });

    await rpc(ana.client.rpc("record_recurring_transaction", recording(id)));

    expect(await giftsFrom(ana, anaCash)).toEqual([false, false]);
  });

  it("refuses a recurring gift that is not money put in", async () => {
    const created = await ana.client.rpc(
      "create_recurring_transaction",
      ruleArgs({ account: joint, to_account: anaCash, gift: true }),
    );
    const id = await createRule(ana, {});
    const { record_first: _, ...edited } = ruleArgs({
      account: joint,
      to_account: anaCash,
      gift: true,
    });
    const updated = await ana.client.rpc("update_recurring_transaction", {
      recurring_transaction_id: id,
      seen_done: 0,
      restart: false,
      ...edited,
    });

    expect(created.error?.message).toBe("only money put in can be a gift");
    expect(updated.error?.message).toBe("only money put in can be a gift");
  });
});

type TransactionArgs = Database["public"]["Functions"]["add_transaction"]["Args"];

function transactionArgs(overrides: Partial<TransactionArgs> = {}): TransactionArgs {
  return {
    transaction_id: crypto.randomUUID(),
    transaction_type: "transfer",
    transaction_date: today(),
    title: null,
    note: null,
    account: anaCash,
    amount: 1_000,
    category: null,
    to_account: joint,
    to_amount: null,
    ...overrides,
  };
}

async function addTransaction(user: User, args: TransactionArgs): Promise<string> {
  await rpc(user.client.rpc("add_transaction", args));
  return args.transaction_id;
}

async function updateTransaction(user: User, args: TransactionArgs) {
  await rpc(user.client.rpc("update_transaction", args));
}

async function rpc(call: PromiseLike<{ error: Error | null }>) {
  const { error } = await call;
  if (error) throw error;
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

// What a device copies: the transactions table, as Row Level Security lets the user see it.
async function rowSeenBy(user: User, transactionId: string) {
  const { data, error } = await user.client
    .from("transactions")
    .select("private_owner")
    .eq("id", transactionId)
    .single();
  if (error) throw error;
  return data;
}

async function detailsOf(user: User, transactionId: string) {
  const { data, error } = await user.client
    .from("transaction_details")
    .select("gift")
    .eq("id", transactionId)
    .single();
  if (error) throw error;
  return data;
}

type RuleArgs = Database["public"]["Functions"]["create_recurring_transaction"]["Args"];

function ruleArgs(overrides: Partial<RuleArgs> = {}): RuleArgs {
  return {
    transaction_type: "transfer",
    title: null,
    note: null,
    account: anaCash,
    amount: 1_000,
    category: null,
    to_account: joint,
    to_amount: null,
    starts_on: today(),
    every: 1,
    unit: "month",
    ends_on: null,
    times: null,
    record_first: false,
    ...overrides,
  };
}

async function createRule(user: User, overrides: Partial<RuleArgs>): Promise<string> {
  const { data, error } = await user.client.rpc(
    "create_recurring_transaction",
    ruleArgs(overrides),
  );
  if (error) throw error;
  return data;
}

function recording(id: string) {
  return {
    recurring_transaction_id: id,
    occurrence: 1,
    transaction_date: today(),
    amount: 1_000,
    to_amount: null,
  };
}

async function giftsFrom(user: User, accountId: string): Promise<boolean[]> {
  const { data, error } = await user.client
    .from("transaction_details")
    .select("gift")
    .eq("from_account_id", accountId);
  if (error) throw error;
  return data.map(({ gift }) => gift === true);
}
