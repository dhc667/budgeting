import { useCallback, useState } from "react";
import { useDeviceKey } from "./device-key";

// A choice the device remembers. `parse` runs only when the screen opens, so it can turn down
// what was stored without ever replacing what the user is choosing now.
export function useRemembered<T>(
  name: string,
  parse: (stored: string | null) => T,
  serialize: (value: T) => string,
): [T, (value: T) => void] {
  const storageKey = useDeviceKey(name);
  const [value, setValue] = useState(() => parse(localStorage.getItem(storageKey)));
  const remember = useCallback(
    (next: T) => {
      localStorage.setItem(storageKey, serialize(next));
      setValue(() => next);
    },
    [storageKey, serialize],
  );
  return [value, remember];
}
