import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useMoney } from "../money/use-money";
import { Card } from "../ui/Card";
import { ContributorIcon } from "./ContributorIcon";
import { useContributors } from "./contributor-queries";
import type { Contributor } from "./read-contributors";

export function ContributorsCard({ spaceId }: { spaceId: string }) {
  const { t } = useTranslation();
  const { data: contributors } = useContributors();
  if (!contributors) return null;
  const inSpace = contributors.filter(({ space_id }) => space_id === spaceId);

  return (
    <Card title={t("contributors.title")}>
      <p className="text-sm text-zinc-500">{t("contributors.explained")}</p>
      {inSpace.length > 0 && (
        <ul className="-mx-2 flex flex-col">
          {inSpace.map((contributor) => (
            <li key={contributor.id}>
              <ContributorRow contributor={contributor} />
            </li>
          ))}
        </ul>
      )}
      <Link
        to={`/spaces/${spaceId}/contributors/new`}
        className="flex h-11 items-center gap-2 self-start font-medium text-emerald-700 dark:text-emerald-400"
      >
        <Plus className="size-5" />
        {t("contributors.add")}
      </Link>
    </Card>
  );
}

function ContributorRow({ contributor }: { contributor: Contributor }) {
  const { t } = useTranslation();
  const money = useMoney();
  const putIn = contributor.totals.filter(({ putIn }) => putIn !== 0);
  return (
    <Link
      to={`/contributors/${contributor.id}`}
      className="flex min-h-14 items-center gap-3 rounded-lg px-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
    >
      <ContributorIcon color={contributor.color} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{contributor.name}</span>
        <span className="truncate text-sm text-zinc-500">
          {putIn.length === 0
            ? t("contributors.nothingYet")
            : t("contributors.putIn", {
                amount: putIn.map(({ putIn, currency }) => money(putIn, currency)).join(", "),
              })}
        </span>
      </span>
    </Link>
  );
}
