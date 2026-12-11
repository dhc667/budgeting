import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "../format/use-format";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ErrorText } from "../ui/ErrorText";
import { inputClass } from "../ui/Field";
import { submitWith } from "../ui/forms";
import { type TargetShare, useSetTargetShares, useTargetShares } from "./target-shares";

export function TargetSharesCard({ spaceId }: { spaceId: string }) {
  const { t } = useTranslation();
  const { data: shares } = useTargetShares(spaceId);
  const save = useSetTargetShares(spaceId);

  return (
    <Card title={t("spaces.targetShares.title")}>
      <p className="-mt-1 text-sm text-zinc-500">{t("spaces.targetShares.explained")}</p>
      {shares && (
        <SharesForm
          key={shares.map(({ who, weight }) => `${who.id}:${weight}`).join(",")}
          shares={shares}
          save={save}
        />
      )}
    </Card>
  );
}

// Keyed by the saved shares, so that a change from elsewhere starts the form over.
function SharesForm({
  shares,
  save,
}: {
  shares: readonly TargetShare[];
  save: ReturnType<typeof useSetTargetShares>;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const [typed, setTyped] = useState(() => shares.map(({ weight }) => String(weight)));
  const weights = typed.map(weightOf);
  const allWeight = weights.reduce<number>((sum, weight) => sum + (weight ?? 0), 0);
  const chosen = shares.flatMap(({ who }, index) => {
    const weight = weights[index];
    return weight === null || weight === undefined ? [] : [{ who, weight }];
  });
  const valid = chosen.length === shares.length;

  const submit = () => {
    if (valid) save.mutate(chosen);
  };

  return (
    <form onSubmit={submitWith(submit)} className="flex flex-col gap-4" noValidate>
      <ul className="flex flex-col gap-2">
        {shares.map(({ who }, index) => {
          const weight = weights[index] ?? null;
          return (
            <li key={who.id} className="flex min-h-11 items-center gap-3">
              <label htmlFor={`share-${who.id}`} className="flex-1 truncate">
                {who.name}
              </label>
              <span className="w-12 text-right text-sm text-zinc-500 tabular-nums">
                {weight !== null && allWeight > 0 ? format.percent(weight / allWeight) : ""}
              </span>
              <input
                id={`share-${who.id}`}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={typed[index] ?? ""}
                onChange={(event) =>
                  setTyped((current) =>
                    current.map((each, at) => (at === index ? event.target.value : each)),
                  )
                }
                aria-invalid={weight === null ? true : undefined}
                className={`${inputClass} w-20 text-right`}
              />
            </li>
          );
        })}
      </ul>
      {!valid && <ErrorText>{t("spaces.targetShares.wholeNumber")}</ErrorText>}
      {save.error && <ErrorText>{t("spaces.errors.saveFailed")}</ErrorText>}
      {save.isSuccess && <p className="text-sm text-emerald-600">{t("spaces.saved")}</p>}
      <Button type="submit" disabled={save.isPending || !valid} className="self-start">
        {t("spaces.targetShares.save")}
      </Button>
    </form>
  );
}

function weightOf(typed: string): number | null {
  const weight = Number(typed);
  return typed.trim() !== "" && Number.isInteger(weight) && weight > 0 ? weight : null;
}
