import type { LucideIcon } from "lucide-react";
import { type Color, swatchClass } from "../colors/colors";

export function RoundIcon({ color, icon: Icon }: { color: Color; icon: LucideIcon }) {
  return (
    <span
      aria-hidden
      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-white ${swatchClass[color]}`}
    >
      <Icon className="size-4" />
    </span>
  );
}
