import { useCallback, useState } from "react";
import { useDeviceKey } from "../instance/device-key";
import type { SettleWay } from "./report-math";

export function useSettleWay(): [SettleWay, (way: SettleWay) => void] {
  const storageKey = useDeviceKey("reportSettleWay");
  const [way, setWay] = useState<SettleWay>(() =>
    localStorage.getItem(storageKey) === "onlyPutIn" ? "onlyPutIn" : "putInOrTakeOut",
  );
  const choose = useCallback(
    (next: SettleWay) => {
      localStorage.setItem(storageKey, next);
      setWay(next);
    },
    [storageKey],
  );
  return [way, choose];
}
