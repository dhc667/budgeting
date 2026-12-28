import * as z from "zod/mini";
import type { DateRange } from "../format/days";
import { useRemembered } from "../instance/remembered";
import { parseJson } from "../parse-json";
import { quickChoiceOf, quickChoices, quickPeriods } from "./periods";

export function useRememberedPeriod(today: string): [DateRange, (period: DateRange) => void] {
  const [chosen, remember] = useRemembered("reportPeriod", parseChosen, serializeChosen);
  return [periodOf(chosen, today), (period) => remember(chosenPeriod(period, today))];
}

export function parseChosen(stored: string | null): ChosenPeriod {
  return parseJson(chosenSchema, stored) ?? "thisMonth";
}

export function serializeChosen(chosen: ChosenPeriod): string {
  return JSON.stringify(chosen);
}

export function periodOf(chosen: ChosenPeriod, today: string): DateRange {
  return typeof chosen === "string" ? quickPeriods[chosen](today) : chosen;
}

// A quick choice is kept by name rather than by its dates, so "this month" chosen in December
// means January once January comes.
export function chosenPeriod(period: DateRange, today: string): ChosenPeriod {
  return quickChoiceOf(period, today) ?? period;
}

const day = z.union([z.literal(""), z.iso.date()]);
const chosenSchema = z.union([z.enum(quickChoices), z.object({ from: day, to: day })]);
type ChosenPeriod = z.infer<typeof chosenSchema>;
