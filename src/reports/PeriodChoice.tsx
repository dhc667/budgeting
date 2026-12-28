import { useTranslation } from "react-i18next";
import type { DateRange } from "../format/days";
import { Button } from "../ui/Button";
import { DateField } from "../ui/DateField";
import { type QuickChoice, quickChoiceOf, quickChoices, quickPeriods } from "./periods";

export function PeriodChoice({
  period,
  onChange,
  today,
}: {
  period: DateRange;
  onChange: (period: DateRange) => void;
  today: string;
}) {
  const { t } = useTranslation();
  const names: Record<QuickChoice, string> = {
    thisMonth: t("reports.period.thisMonth"),
    lastMonth: t("reports.period.lastMonth"),
    thisYear: t("reports.period.thisYear"),
    allTime: t("reports.period.allTime"),
  };
  const chosen = quickChoiceOf(period, today);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <DateField
          label={t("reports.period.from")}
          value={period.from}
          onChange={(event) => onChange({ ...period, from: event.target.value })}
        />
        <DateField
          label={t("reports.period.to")}
          value={period.to}
          onChange={(event) => onChange({ ...period, to: event.target.value })}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {quickChoices.map((choice) => (
          <Button
            key={choice}
            variant="secondary"
            aria-pressed={choice === chosen}
            className="h-9 px-3 text-sm aria-pressed:border-emerald-600 aria-pressed:text-emerald-700 dark:aria-pressed:border-emerald-500 dark:aria-pressed:text-emerald-400"
            onClick={() => onChange(quickPeriods[choice](today))}
          >
            {names[choice]}
          </Button>
        ))}
      </div>
    </div>
  );
}
