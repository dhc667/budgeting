import { useTranslation } from "react-i18next";
import type { DateRange } from "../format/days";
import { Button } from "../ui/Button";
import { DateField } from "../ui/DateField";
import { allTime, lastMonth, thisMonth, thisYear } from "./periods";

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
  const quick = [
    { name: t("reports.period.thisMonth"), period: thisMonth(today) },
    { name: t("reports.period.lastMonth"), period: lastMonth(today) },
    { name: t("reports.period.thisYear"), period: thisYear(today) },
    { name: t("reports.period.allTime"), period: allTime },
  ];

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
        {quick.map((choice) => (
          <Button
            key={choice.name}
            variant="secondary"
            aria-pressed={choice.period.from === period.from && choice.period.to === period.to}
            className="h-9 px-3 text-sm aria-pressed:border-emerald-600 aria-pressed:text-emerald-700 dark:aria-pressed:border-emerald-500 dark:aria-pressed:text-emerald-400"
            onClick={() => onChange(choice.period)}
          >
            {choice.name}
          </Button>
        ))}
      </div>
    </div>
  );
}
