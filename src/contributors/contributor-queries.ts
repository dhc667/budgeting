import { useSupabase } from "../instance/instance-context";
import { useCopyMutation, useCopyQuery } from "../sync/copy-query";
import {
  type ContributorDetails,
  createContributor,
  deleteContributor,
  updateContributor,
} from "./contributor-writes";
import { readContributors } from "./read-contributors";

export function useContributors() {
  return useCopyQuery(["contributors"], ({ rows }) => readContributors(rows));
}

export function useCreateContributor() {
  const supabase = useSupabase();
  return useCopyMutation(({ spaceId, ...details }: ContributorDetails & { spaceId: string }) =>
    createContributor(supabase, spaceId, details),
  );
}

export function useUpdateContributor(contributorId: string) {
  const supabase = useSupabase();
  return useCopyMutation((details: ContributorDetails) =>
    updateContributor(supabase, contributorId, details),
  );
}

export function useDeleteContributor(contributorId: string) {
  const supabase = useSupabase();
  return useCopyMutation(() => deleteContributor(supabase, contributorId));
}
