import type { ReactNode } from "react";
import { ColorChoice } from "../colors/ColorChoice";
import { type Color, colors } from "../colors/colors";
import { findNamed } from "../names";
import { isUniqueViolation, violatedConstraint } from "../supabase/errors";
import { Button } from "./Button";
import { ErrorText } from "./ErrorText";
import { Field } from "./Field";
import { choiceField, submitWith, textField } from "./forms";
import { useNameField } from "./name-field";

type NamedColorDetails = { name: string; color: Color };

type NamedColorFormMessages = {
  name: string;
  nameHint: string;
  nameTaken: (name: string) => string;
  nameBlank: string;
  saveFailed: string;
  saved: string;
};

type NamedColorFormProps = {
  spaceId: string;
  // The entry being edited, whose name is its own to keep.
  editingId?: string;
  siblings: { id: string; space_id: string; name: string }[];
  initial: NamedColorDetails;
  extraFields?: ReactNode;
  messages: NamedColorFormMessages;
  submitLabel: string;
  mutation: { isPending: boolean; isSuccess: boolean; error: Error | null };
  onSave: (details: NamedColorDetails) => void;
};

export function NamedColorForm({
  spaceId,
  editingId,
  siblings,
  initial,
  extraFields,
  messages,
  submitLabel,
  mutation,
  onSave,
}: NamedColorFormProps) {
  const nameField = useNameField(initial.name, mutation.error);
  const clash = findNamed(
    siblings.filter(({ id, space_id }) => space_id === spaceId && id !== editingId),
    nameField.name,
  );
  const save = (form: FormData) => {
    if (clash) return;
    const name = textField(form, "name").trim();
    nameField.saving(name);
    onSave({ name, color: choiceField(form, "color", colors) ?? initial.color });
  };

  return (
    <form onSubmit={submitWith(save)} className="flex flex-col gap-4">
      {extraFields}
      <Field
        label={messages.name}
        hint={messages.nameHint}
        name="name"
        defaultValue={initial.name}
        onChange={(event) => nameField.setName(event.target.value)}
        error={
          clash || nameField.refused ? messages.nameTaken(clash?.name ?? nameField.name) : undefined
        }
        required
      />
      <ColorChoice defaultValue={initial.color} />
      {mutation.error && !isUniqueViolation(mutation.error) && (
        <ErrorText>
          {violatedConstraint(mutation.error) === "name_not_blank"
            ? messages.nameBlank
            : messages.saveFailed}
        </ErrorText>
      )}
      {mutation.isSuccess && <p className="text-sm text-emerald-600">{messages.saved}</p>}
      <Button type="submit" disabled={mutation.isPending} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
