import { HeartHandshake } from "lucide-react";
import type { Color } from "../colors/colors";
import { RoundIcon } from "../ui/RoundIcon";

export function ContributorIcon({ color }: { color: Color }) {
  return <RoundIcon color={color} icon={HeartHandshake} />;
}
