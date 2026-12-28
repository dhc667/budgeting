import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { localToday } from "../format/days";
import { earliestMissing } from "../rates/convert-dated";
import { useBackfillMissingRates } from "../rates/rate-queries";
import { isPrivate } from "../spaces/space";
import { Card } from "../ui/Card";
import { ErrorText } from "../ui/ErrorText";
import { IncomeVsExpense } from "./IncomeVsExpense";
import { NetWorthChart } from "./NetWorthChart";
import { lastMonths } from "./periods";
import { categoryTotals, incomeVsExpense, putInTotals } from "./report-math";
import { type ReportData, useReportData } from "./report-queries";
import { ByCategory, type FlowKind } from "./ByCategory";
import { PeriodChoice } from "./PeriodChoice";
import { useRememberedPeriod } from "./remembered-period";
import { useSettleWay } from "./settle-way";
import { WhoPutIn } from "./WhoPutIn";

const monthsShown = 12;

export function ReportsScreen() {
  const { t } = useTranslation();
  const { data, failed } = useReportData();

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("reports.title")}</h1>
      {failed && <ErrorText>{t("reports.errors.loadFailed")}</ErrorText>}
      {data && <Reports data={data} />}
    </div>
  );
}

// The rates sync is nudged once for the whole screen, whichever report lacked a rate.
function Reports({ data }: { data: ReportData }) {
  const { t } = useTranslation();
  const [period, setPeriod] = useRememberedPeriod(localToday());
  const [kind, setKind] = useState<FlowKind>("expense");
  const byCategory = categoryTotals(data.flows, kind, period, data.conversion);
  const incomeExpense = useMemo(
    () => incomeVsExpense(data.flows, lastMonths(monthsShown, localToday()), data.conversion),
    [data.flows, data.conversion],
  );
  const sharedSpaces = data.spaces.filter((space) => !isPrivate(space));
  const [pickedSpaceId, setPickedSpaceId] = useState<string | null>(null);
  const putInSpace = sharedSpaces.find(({ id }) => id === pickedSpaceId) ?? sharedSpaces[0];
  const [settleWay, setSettleWay] = useSettleWay();
  const settling = data.settling.find(({ spaceId }) => spaceId === putInSpace?.id);
  const putIn =
    settling && putInTotals(data.putIn, settling, period, data.conversion, settleWay, localToday());
  useBackfillMissingRates(
    earliestMissing(
      byCategory.missing,
      incomeExpense.missing,
      data.netWorth.missing,
      putIn?.missing ?? [],
    ),
  );

  return (
    <>
      <Card title={t("reports.period.title")}>
        <PeriodChoice period={period} onChange={setPeriod} today={localToday()} />
      </Card>
      <ByCategory
        report={byCategory}
        kind={kind}
        onKindChange={setKind}
        period={period}
        data={data}
      />
      {putInSpace && putIn && (
        <WhoPutIn
          report={putIn}
          spaces={sharedSpaces}
          spaceId={putInSpace.id}
          onSpaceChange={setPickedSpaceId}
          settleWay={settleWay}
          onSettleWayChange={setSettleWay}
          currency={data.conversion.currency}
        />
      )}
      <IncomeVsExpense report={incomeExpense} data={data} />
      <NetWorthChart data={data} />
    </>
  );
}
