import { useRemembered } from "../instance/remembered";
import type { SettleWay } from "./report-math";

export function useSettleWay(): [SettleWay, (way: SettleWay) => void] {
  return useRemembered("reportSettleWay", parseWay, String);
}

function parseWay(stored: string | null): SettleWay {
  return stored === "onlyPutIn" ? "onlyPutIn" : "putInOrTakeOut";
}
