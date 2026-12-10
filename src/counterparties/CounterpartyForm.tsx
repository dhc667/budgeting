import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NamedColorForm } from "../ui/NamedColorForm";
import { useCounterparties } from "./counterparty-queries";
import type { CounterpartyDetails } from "./counterparty-writes";

type CounterpartyFormProps = {
  spaceId: string;
  counterpartyId?: string;
  initial: CounterpartyDetails;
  extraFields?: ReactNode;
  submitLabel: string;
  mutation: { isPending: boolean; isSuccess: boolean; error: Error | null };
  onSave: (details: CounterpartyDetails) => void;
};

export function CounterpartyForm({ counterpartyId, ...props }: CounterpartyFormProps) {
  const { t } = useTranslation();
  const { data: siblings = [] } = useCounterparties();
  return (
    <NamedColorForm
      {...props}
      editingId={counterpartyId}
      siblings={siblings}
      messages={{
        name: t("counterparties.form.name"),
        nameHint: t("counterparties.form.nameHint"),
        nameTaken: (name) => t("counterparties.errors.nameTaken", { name }),
        nameBlank: t("counterparties.errors.nameBlank"),
        saveFailed: t("counterparties.errors.saveFailed"),
        saved: t("counterparties.form.saved"),
      }}
    />
  );
}
