import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useAccountOption } from "../accounts/account-options";
import type { Account } from "../accounts/account-queries";
import { categoryOptions } from "../categories/category-options";
import type { Category } from "../categories/category-queries";
import { contributorOption } from "../contributors/contributor-option";
import type { Contributor } from "../contributors/read-contributors";
import { bySpace } from "../spaces/by-space";
import { spaceName } from "../spaces/space";
import type { Space } from "../spaces/space-queries";
import { Picker, type PickerGroup } from "../ui/Picker";

type AccountPickerProps = {
  label: string;
  accounts: Account[];
  contributors?: Contributor[];
  spaces: Space[];
  value: string | null;
  onChange: (id: string) => void;
};

// Every space's accounts are offered, whatever the space picker shows.
export function AccountPicker({
  label,
  accounts,
  contributors = [],
  spaces,
  value,
  onChange,
}: AccountPickerProps) {
  const { t } = useTranslation();
  const accountOption = useAccountOption();
  const accountGroups = bySpace(spaces, accounts, t, (inSpace) => inSpace.map(accountOption));
  return (
    <Picker
      label={label}
      groups={[...accountGroups, ...contributorGroups(contributors, spaces, t)]}
      value={value}
      onChange={onChange}
      placeholder={t("transactions.form.chooseAccount")}
    />
  );
}

// Apart from the accounts, so a contributor never reads as one; named for their space when more
// than one space is offered.
function contributorGroups(
  contributors: Contributor[],
  spaces: Space[],
  t: TFunction,
): PickerGroup[] {
  return spaces
    .map((space) => ({
      heading:
        spaces.length > 1
          ? t("transactions.form.contributorsIn", { space: spaceName(space, t) })
          : t("transactions.form.contributors"),
      options: contributors.filter(({ space_id }) => space_id === space.id).map(contributorOption),
    }))
    .filter(({ options }) => options.length > 0);
}

type CategoryPickerProps = {
  categories: Category[];
  value: string | null;
  onChange: (categoryId: string) => void;
};

export function CategoryPicker({ categories, value, onChange }: CategoryPickerProps) {
  const { t } = useTranslation();
  return (
    <Picker
      label={t("transactions.form.category")}
      groups={[{ heading: null, options: categoryOptions(categories) }]}
      value={value}
      onChange={onChange}
      placeholder={t("transactions.form.chooseCategory")}
    />
  );
}
