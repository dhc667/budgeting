import { HandCoins } from "lucide-react";
import type { Color } from "../colors/colors";
import { RoundIcon } from "../ui/RoundIcon";

export function CounterpartyIcon({ color }: { color: Color }) {
  return <RoundIcon color={color} icon={HandCoins} />;
}
