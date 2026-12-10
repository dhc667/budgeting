import { ColorDot } from "../colors/ColorDot";
import type { PickerOption } from "../ui/Picker";
import type { Contributor } from "./read-contributors";

export function contributorOption({ id, name, color }: Contributor): PickerOption {
  return {
    id,
    label: name,
    icon: <ColorDot color={color} />,
    content: (
      <>
        <ColorDot color={color} />
        <span className="flex-1 truncate">{name}</span>
      </>
    ),
  };
}
