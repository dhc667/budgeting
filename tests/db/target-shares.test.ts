import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addAccount } from "../support/accounts.ts";
import {
  createSpace,
  signedInUser,
  sql,
  type SignedInUser as User,
  uniqueName,
} from "../support/local-instance.ts";

afterAll(() => sql.end());

let ana: User;
let ben: User;
let familyId: string;
let mom: string;

beforeEach(async () => {
  [ana, ben] = await Promise.all([signedInUser("Ana"), signedInUser("Ben")]);
  familyId = await createSpace(ana, uniqueName("Family"), []);
  const { data, error } = await ana.client.rpc("create_contributor", {
    space: familyId,
    contributor_name: "Mom",
    contributor_color: "blue",
  });
  if (error) throw error;
  mom = data;
});

describe("target shares", () => {
  it("start equal for members and contributors", async () => {
    expect(await sharesIn(familyId)).toEqual({ [ana.userId]: 1, [mom]: 1 });
  });

  it("are set together for members and contributors", async () => {
    await setShares(ana, { [ana.userId]: 3, [mom]: 2 });

    expect(await sharesIn(familyId)).toEqual({ [ana.userId]: 3, [mom]: 2 });
  });

  it("start a newcomer at the average of everyone's", async () => {
    await setShares(ana, { [ana.userId]: 60, [mom]: 30 });

    const joined = await ana.client
      .from("space_members")
      .insert({ space_id: familyId, user_id: ben.userId });
    const aunt = await ana.client.rpc("create_contributor", {
      space: familyId,
      contributor_name: "Aunt",
      contributor_color: "red",
    });

    expect(joined.error).toBeNull();
    expect(await sharesIn(familyId)).toEqual({
      [ana.userId]: 60,
      [mom]: 30,
      [ben.userId]: 45,
      [aunt.data ?? ""]: 45,
    });
  });

  it("can't be set by someone outside the space", async () => {
    const { error } = await ana.client.rpc("set_target_shares", {
      space: familyId,
      people: [ben.userId],
      shares: [2],
    });
    const fromOutside = await ben.client.rpc("set_target_shares", {
      space: familyId,
      people: [mom],
      shares: [2],
    });

    expect(error?.message).toBe("no such member or contributor in this space");
    expect(fromOutside.error?.message).toBe("only a member of a space can set its target shares");
    expect(await sharesIn(familyId)).toEqual({ [ana.userId]: 1, [mom]: 1 });
  });

  it("are above zero", async () => {
    const { error } = await ana.client.rpc("set_target_shares", {
      space: familyId,
      people: [ana.userId, mom],
      shares: [2, 0],
    });

    expect(error?.code).toBe("23514");
    expect(await sharesIn(familyId)).toEqual({ [ana.userId]: 1, [mom]: 1 });
  });
});

describe("keeping an account out of settling", () => {
  it("is up to the space's members", async () => {
    const reserve = await addAccount(ana, familyId, "Reserve");

    const fromOutside = await ben.client
      .from("accounts")
      .update({ kept_out_of_settling: true })
      .eq("id", reserve)
      .select("id");
    const { error } = await ana.client
      .from("accounts")
      .update({ kept_out_of_settling: true })
      .eq("id", reserve);

    expect(fromOutside.data).toEqual([]);
    expect(error).toBeNull();
    const { data } = await ana.client
      .from("accounts")
      .select("kept_out_of_settling")
      .eq("id", reserve)
      .single();
    expect(data?.kept_out_of_settling).toBe(true);
  });
});

async function setShares(user: User, shares: Record<string, number>) {
  const { error } = await user.client.rpc("set_target_shares", {
    space: familyId,
    people: Object.keys(shares),
    shares: Object.values(shares),
  });
  if (error) throw error;
}

async function sharesIn(spaceId: string): Promise<Record<string, number | null>> {
  const [members, contributors] = await Promise.all([
    ana.client.from("space_members").select("user_id, target_share").eq("space_id", spaceId),
    ana.client
      .from("ledger_accounts")
      .select("id, target_share")
      .eq("space_id", spaceId)
      .eq("kind", "contributor"),
  ]);
  const shares: Record<string, number | null> = {};
  for (const { user_id, target_share } of members.data ?? []) shares[user_id] = target_share;
  for (const { id, target_share } of contributors.data ?? []) shares[id] = target_share;
  return shares;
}
