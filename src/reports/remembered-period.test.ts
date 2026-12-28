import { describe, expect, it } from "vitest";
import type { DateRange } from "../format/days";
import { allTime, lastMonth, thisMonth, thisYear } from "./periods";
import { chosenPeriod, parseChosen, periodOf, serializeChosen } from "./remembered-period";

const december = "2026-12-28";
const january = "2027-01-03";

describe("remembering the report period", () => {
  it("moves a quick choice along with the calendar", () => {
    expect(reopenedInJanuary(thisMonth(december))).toEqual(thisMonth(january));
    expect(reopenedInJanuary(lastMonth(december))).toEqual(lastMonth(january));
    expect(reopenedInJanuary(thisYear(december))).toEqual(thisYear(january));
    expect(reopenedInJanuary(allTime)).toEqual(allTime);
  });

  it("keeps typed dates as they are, open sides included", () => {
    const typed = { from: "2026-11-07", to: "2026-12-10" };
    const open = { from: "2026-11-07", to: "" };

    expect(reopenedInJanuary(typed)).toEqual(typed);
    expect(reopenedInJanuary(open)).toEqual(open);
  });

  it("shows this month when nothing readable was kept", () => {
    expect(periodOf(parseChosen(null), january)).toEqual(thisMonth(january));
    expect(periodOf(parseChosen("{not json"), january)).toEqual(thisMonth(january));
    expect(periodOf(parseChosen('"fortnight"'), january)).toEqual(thisMonth(january));
    expect(periodOf(parseChosen('{"from":"soon","to":""}'), january)).toEqual(thisMonth(january));
  });
});

function reopenedInJanuary(chosenInDecember: DateRange): DateRange {
  const stored = serializeChosen(chosenPeriod(chosenInDecember, december));
  return periodOf(parseChosen(stored), january);
}
