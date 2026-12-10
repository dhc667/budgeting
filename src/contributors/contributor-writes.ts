// Shared with the app CLI, which runs under Node's type stripping: import only with extensions.
import type { AppSupabase } from "../supabase/client.ts";
import type { Enums } from "../supabase/database.types.ts";

// An id generated beforehand makes a retry save the contributor once.
export async function createContributor(
  supabase: AppSupabase,
  spaceId: string,
  { name, color }: ContributorDetails,
  id?: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("create_contributor", {
    space: spaceId,
    contributor_name: name,
    contributor_color: color,
    contributor_id: id,
  });
  if (error) throw error;
  return data;
}

export async function updateContributor(
  supabase: AppSupabase,
  contributorId: string,
  { name, color }: ContributorDetails,
) {
  const { error } = await supabase.rpc("update_contributor", {
    contributor_id: contributorId,
    contributor_name: name,
    contributor_color: color,
  });
  if (error) throw error;
}

export async function deleteContributor(supabase: AppSupabase, contributorId: string) {
  const { error } = await supabase.rpc("delete_contributor", { contributor_id: contributorId });
  if (error) throw error;
}

export type ContributorDetails = { name: string; color: Enums<"color"> };
