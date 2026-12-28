import { useRemembered } from "../instance/remembered";

export function useSubcategoriesShown(): [boolean, (shown: boolean) => void] {
  return useRemembered("reportSubcategories", parseShown, String);
}

function parseShown(stored: string | null): boolean {
  return stored === "true";
}
