import { useTranslation } from "react-i18next";
import { NamedColorForm } from "../ui/NamedColorForm";
import { useContributors } from "./contributor-queries";
import type { ContributorDetails } from "./contributor-writes";

type ContributorFormProps = {
  spaceId: string;
  contributorId?: string;
  initial: ContributorDetails;
  submitLabel: string;
  mutation: { isPending: boolean; isSuccess: boolean; error: Error | null };
  onSave: (details: ContributorDetails) => void;
};

export function ContributorForm({ contributorId, ...props }: ContributorFormProps) {
  const { t } = useTranslation();
  const { data: siblings = [] } = useContributors();
  return (
    <NamedColorForm
      {...props}
      editingId={contributorId}
      siblings={siblings}
      messages={{
        name: t("contributors.form.name"),
        nameHint: t("contributors.form.nameHint"),
        nameTaken: (name) => t("contributors.errors.nameTaken", { name }),
        nameBlank: t("contributors.errors.nameBlank"),
        saveFailed: t("contributors.errors.saveFailed"),
        saved: t("contributors.form.saved"),
      }}
    />
  );
}
