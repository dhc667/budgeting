import { useSupabase } from "../instance/instance-context";
import type { Person } from "../reports/read-put-in";
import { keyOfId, type Rows } from "../sync/copy";
import { useCopyMutation, useCopyQuery } from "../sync/copy-query";

export function useTargetShares(spaceId: string) {
  return useCopyQuery(["targetShares", spaceId], ({ rows }) => readTargetShares(rows, spaceId));
}

export function useSetTargetShares(spaceId: string) {
  const supabase = useSupabase();
  return useCopyMutation(async (shares: readonly TargetShare[]) => {
    const { error } = await supabase.rpc("set_target_shares", {
      space: spaceId,
      people: shares.map(({ who }) => who.id),
      shares: shares.map(({ weight }) => weight),
    });
    if (error) throw error;
  });
}

// Members first, as the space's screen lists them.
export function readTargetShares(
  rows: Pick<Rows, "space_members" | "profiles" | "ledger_accounts">,
  spaceId: string,
): TargetShare[] {
  return [...memberShares(rows, spaceId), ...contributorShares(rows, spaceId)];
}

function memberShares(
  { space_members, profiles }: Pick<Rows, "space_members" | "profiles">,
  spaceId: string,
): TargetShare[] {
  return [...space_members.values()].flatMap(({ space_id, user_id, target_share }) => {
    const profile = profiles.get(keyOfId(user_id));
    if (space_id !== spaceId || !profile) return [];
    return [
      { who: { id: user_id, name: profile.display_name, kind: "user" }, weight: target_share },
    ];
  });
}

function contributorShares(
  { ledger_accounts }: Pick<Rows, "ledger_accounts">,
  spaceId: string,
): TargetShare[] {
  return [...ledger_accounts.values()]
    .flatMap(({ id, space_id, kind, name, target_share }): TargetShare[] =>
      space_id === spaceId && kind === "contributor" && target_share !== null
        ? [{ who: { id, name: name ?? "", kind: "contributor" }, weight: target_share }]
        : [],
    )
    .sort((a, b) => a.who.name.localeCompare(b.who.name));
}

// A weight, against the others' in the space.
export type TargetShare = { who: Person; weight: number };
