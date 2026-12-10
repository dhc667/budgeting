import { ArrowDownLeft, ArrowUpRight, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { ColorDot } from "../colors/ColorDot";
import { useMoney } from "../money/use-money";
import { afterSuccess } from "../query-client";
import { spaceName } from "../spaces/space";
import { useSpaces } from "../spaces/space-queries";
import { TransactionList } from "../transactions/TransactionList";
import { BackLink } from "../ui/BackLink";
import { Button } from "../ui/Button";
import { buttonClass } from "../ui/button-class";
import { Card, EmptyState } from "../ui/Card";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ErrorText } from "../ui/ErrorText";
import { useContributors, useDeleteContributor, useUpdateContributor } from "./contributor-queries";
import { ContributorForm } from "./ContributorForm";
import type { Contributor, ContributorTotals } from "./read-contributors";

export function ContributorScreen() {
  const { t } = useTranslation();
  const { contributorId = "" } = useParams();
  const { data: contributors } = useContributors();
  const { data: spaces = [] } = useSpaces();
  if (!contributors) return null;
  const contributor = contributors.find(({ id }) => id === contributorId);
  if (!contributor) return <ContributorNotFound />;
  const space = spaces.find(({ id }) => id === contributor.space_id);

  // Keyed so that another contributor's screen starts with a fresh form rather than this one's.
  return (
    <div key={contributor.id} className="flex max-w-xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        {space ? (
          <BackLink to={`/spaces/${space.id}`} place={spaceName(space, t)} />
        ) : (
          <BackLink to="/spaces" place={t("spaces.title")} />
        )}
        <h1 className="flex items-center gap-3 text-2xl font-semibold">
          <ColorDot color={contributor.color} />
          {contributor.name}
        </h1>
        {space && <p className="text-sm text-zinc-500">{spaceName(space, t)}</p>}
      </header>
      <PutInCard contributor={contributor} />
      <Card title={t("transactions.title")}>
        <TransactionList
          filter={{ contributorIds: [contributor.id] }}
          empty={t("contributors.noTransactions")}
        />
      </Card>
      <EditCard contributor={contributor} />
      <DeleteCard contributor={contributor} />
    </div>
  );
}

function ContributorNotFound() {
  const { t } = useTranslation();
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <EmptyState>{t("contributors.notFound")}</EmptyState>
      <Link to="/spaces" className="font-medium text-emerald-700 dark:text-emerald-400">
        {t("spaces.backToSpaces")}
      </Link>
    </div>
  );
}

function PutInCard({ contributor }: { contributor: Contributor }) {
  const { t } = useTranslation();
  const { id, name, totals } = contributor;
  const newTransaction = (type: string) => `/transactions/new?type=${type}&contributor=${id}`;
  return (
    <Card title={t("contributors.putInTitle")}>
      {totals.length === 0 ? (
        <p className="text-sm text-zinc-500">{t("contributors.nothingYet")}</p>
      ) : (
        totals.map((total) => <CurrencyTotals key={total.currency} totals={total} />)
      )}
      <div className="flex flex-wrap gap-3">
        <Link to={newTransaction("chipped_in")} className={buttonClass()}>
          <ArrowDownLeft className="size-5" />
          {t("contributors.chipIn", { name })}
        </Link>
        <Link to={newTransaction("paid_by")} className={buttonClass()}>
          <ShoppingBag className="size-5" />
          {t("contributors.pay", { name })}
        </Link>
        <Link to={newTransaction("given_back")} className={buttonClass("secondary")}>
          <ArrowUpRight className="size-5" />
          {t("contributors.giveBack", { name })}
        </Link>
      </div>
    </Card>
  );
}

function CurrencyTotals({ totals }: { totals: ContributorTotals }) {
  const { t } = useTranslation();
  const money = useMoney();
  const { currency, chippedIn, paid, givenBack, putIn } = totals;
  return (
    <section className="flex flex-col gap-1">
      <p className="text-lg font-semibold">
        {t("contributors.putIn", { amount: money(putIn, currency) })}
      </p>
      <p className="text-sm text-zinc-500">
        {t("contributors.breakdown", {
          chippedIn: money(chippedIn, currency),
          paid: money(paid, currency),
          givenBack: money(givenBack, currency),
        })}
      </p>
    </section>
  );
}

function EditCard({ contributor }: { contributor: Contributor }) {
  const { t } = useTranslation();
  const updateContributor = useUpdateContributor(contributor.id);
  return (
    <Card title={t("contributors.details")}>
      <ContributorForm
        spaceId={contributor.space_id}
        contributorId={contributor.id}
        initial={{ name: contributor.name, color: contributor.color }}
        submitLabel={t("contributors.form.save")}
        mutation={updateContributor}
        onSave={(details) => updateContributor.mutate(details)}
      />
    </Card>
  );
}

function DeleteCard({ contributor }: { contributor: Contributor }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const deleteContributor = useDeleteContributor(contributor.id);
  if (contributor.has_transactions) {
    return (
      <Card title={t("contributors.delete.title")}>
        <p className="text-sm text-zinc-500">{t("contributors.delete.hasTransactions")}</p>
      </Card>
    );
  }
  const confirm = () =>
    afterSuccess(deleteContributor.mutateAsync(), () =>
      navigate(`/spaces/${contributor.space_id}`),
    );

  return (
    <Card title={t("contributors.delete.title")}>
      <Button variant="secondary" className="self-start" onClick={() => setConfirming(true)}>
        {t("contributors.delete.submit")}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={t("contributors.delete.confirmTitle", { name: contributor.name })}
        confirmLabel={t("contributors.delete.confirm")}
        danger
        pending={deleteContributor.isPending}
        onConfirm={confirm}
        onCancel={() => {
          deleteContributor.reset();
          setConfirming(false);
        }}
      >
        {deleteContributor.error && <ErrorText>{t("contributors.errors.deleteFailed")}</ErrorText>}
      </ConfirmDialog>
    </Card>
  );
}
