import { useTranslation } from "react-i18next";
import {
  Bar,
  type BarShapeProps,
  BarChart,
  CartesianGrid,
  LabelList,
  Rectangle,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Currency } from "../format/format";
import { useFormat } from "../format/use-format";
import { spaceName } from "../spaces/space";
import type { Space } from "../spaces/space-queries";
import { Card, EmptyState } from "../ui/Card";
import { SelectField } from "../ui/SelectField";
import { ChartFrame } from "./ChartFrame";
import { axisProps, noAnimation, series, tooltipStyle, useChartMoney } from "./chart-style";
import type { PutInReport } from "./report-math";
import { Unconverted } from "./Unconverted";

// Bars rather than a pie, since whoever took out more than they put in has a bar below zero.
export function WhoPutIn({
  report,
  spaces,
  spaceId,
  onSpaceChange,
  currency,
}: {
  report: PutInReport;
  spaces: readonly Space[];
  spaceId: string;
  onSpaceChange: (spaceId: string) => void;
  currency: Currency;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const chartMoney = useChartMoney(currency);
  const { people } = report;
  const bars = people.map((person) => ({
    ...person,
    gainLabel: person.amount >= 0 ? gainLabel(person) : null,
    lossLabel: person.amount < 0 ? chartMoney.compact(person.amount) : null,
  }));

  function gainLabel(person: PutInReport["people"][number]) {
    const amount = chartMoney.compact(person.amount);
    return person.share === null ? amount : `${amount} · ${format.percent(person.share)}`;
  }

  return (
    <Card title={t("reports.putIn.title")}>
      <p className="-mt-1 text-sm text-zinc-500">{t("reports.putIn.hint")}</p>
      {spaces.length > 1 && (
        <SelectField
          label={t("reports.putIn.space")}
          value={spaceId}
          onChange={(event) => onSpaceChange(event.target.value)}
        >
          {spaces.map((space) => (
            <option key={space.id} value={space.id}>
              {spaceName(space, t)}
            </option>
          ))}
        </SelectField>
      )}
      {people.length === 0 ? (
        <EmptyState>{t("reports.putIn.none")}</EmptyState>
      ) : (
        <>
          <ChartFrame height={barHeight * people.length + axisHeight}>
            <BarChart
              data={bars}
              layout="vertical"
              margin={{ right: labelRoom, left: labelRoom / 2 }}
              aria-label={t("reports.putIn.chart")}
            >
              <CartesianGrid horizontal={false} stroke="currentColor" strokeOpacity={0.2} />
              <XAxis type="number" tickFormatter={chartMoney.compact} {...axisProps} />
              <YAxis type="category" dataKey="name" width="auto" {...axisProps} />
              <ReferenceLine x={0} stroke="currentColor" />
              <Tooltip {...tooltipStyle} formatter={chartMoney.full} />
              <Bar
                dataKey="amount"
                name={t("reports.putIn.amount")}
                shape={(props: BarShapeProps) => (
                  <Rectangle
                    {...props}
                    fill={(people[props.index]?.amount ?? 0) < 0 ? series.expense : series.income}
                  />
                )}
                {...noAnimation}
              >
                <LabelList dataKey="gainLabel" position="right" {...labelProps} />
                {/* Recharts puts "left" of a negative bar at its zero end, clear of the names. */}
                <LabelList dataKey="lossLabel" position="left" {...labelProps} />
              </Bar>
            </BarChart>
          </ChartFrame>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500">
              <tr>
                <th className="py-1 font-medium">{t("reports.putIn.person")}</th>
                <th className="py-1 text-right font-medium">{t("reports.putIn.amount")}</th>
                <th className="py-1 text-right font-medium">{t("reports.putIn.share")}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {people.map((person) => (
                <tr key={person.id} className="border-t border-zinc-100 dark:border-zinc-800">
                  <th scope="row" className="py-2 text-left font-normal">
                    {person.name}
                  </th>
                  <td
                    className={`py-2 text-right ${person.amount < 0 ? "text-red-600 dark:text-red-400" : ""}`}
                  >
                    {format.money(person.amount, currency)}
                  </td>
                  <td className="py-2 text-right text-zinc-500">
                    {person.share === null ? "" : format.percent(person.share)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <Unconverted missing={report.missing} />
    </Card>
  );
}

const barHeight = 36;
const axisHeight = 32;
const labelRoom = 96;
const labelProps = { fill: "currentColor", fontSize: 12, ...noAnimation };
