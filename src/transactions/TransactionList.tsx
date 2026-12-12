import { ArrowLeftRight, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { type Account, useAccounts } from "../accounts/account-queries";
import { CategoryIcon } from "../categories/CategoryIcon";
import { type Category, useCategories } from "../categories/category-queries";
import { ContributorIcon } from "../contributors/ContributorIcon";
import { CounterpartyIcon } from "../counterparties/CounterpartyIcon";
import { useFormat } from "../format/use-format";
import { groupBy } from "../group-by";
import { useMoney } from "../money/use-money";
import { isNonEmpty, type NonEmpty } from "../non-empty";
import { displayNameOf, useUsers } from "../profile/profile-queries";
import { isPrivate } from "../spaces/space";
import { useSpaces } from "../spaces/space-queries";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/Card";
import { ErrorText } from "../ui/ErrorText";
import { openedFrom } from "./list-filters";
import type { TransactionType } from "./transaction-writes";
import {
  type Outsiders,
  type SeenFrom,
  type ShownAmount,
  shownAmount,
  signedAmount,
  transactionLabel,
  useOutsiders,
} from "./transaction";
import {
  type ListDay,
  type Transaction,
  type TransactionFilter,
  useDayTotals,
  useTransactions,
} from "./transaction-queries";

type TransactionListProps = { filter: TransactionFilter; empty?: string };

export function TransactionList({ filter, empty }: TransactionListProps) {
  const { t } = useTranslation();
  const { data, error, showMore } = useTransactions(filter);
  const totals = useDayTotals(data?.days);
  if (error) return <ErrorText>{t("transactions.errors.loadFailed")}</ErrorText>;
  if (!data) return null;

  return (
    <div className="flex flex-col gap-3">
      <TransactionGroups
        transactions={data.transactions}
        seenFrom={seenFrom(filter)}
        empty={empty}
        days={data.days}
        totals={totals}
      />
      {data.hasMore && (
        <Button variant="secondary" onClick={showMore} className="self-start">
          {t("transactions.showMore")}
        </Button>
      )}
    </div>
  );
}

type TransactionGroupsProps = {
  transactions: Transaction[];
  seenFrom?: SeenFrom;
  empty?: string;
  days?: readonly ListDay[];
  totals?: DayTotals;
};

export function TransactionGroups({
  transactions,
  seenFrom,
  empty,
  days,
  totals,
}: TransactionGroupsProps) {
  const { t } = useTranslation();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const outsiders = useOutsiders();
  if (!accounts || !categories || !outsiders) return null;
  if (transactions.length === 0) return <EmptyState>{empty ?? t("transactions.none")}</EmptyState>;

  return (
    <div className="flex flex-col gap-5">
      {byDay(transactions).map(({ day, transactions }) => (
        <section key={day} className="flex flex-col gap-1">
          <DayHeader
            day={day}
            shown={transactions.length}
            listDay={days?.find((listDay) => listDay.day === day)}
            totals={totals}
          />
          <ul className="-mx-2 flex flex-col">
            {alike(transactions).map((units) => (
              <li key={units[0].id}>
                <Units
                  units={units}
                  accounts={accounts}
                  categories={categories}
                  outsiders={outsiders}
                  seenFrom={seenFrom}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

type DayHeaderProps = {
  day: string;
  shown: number;
  listDay: ListDay | undefined;
  totals: DayTotals | undefined;
};

function DayHeader({ day, shown, listDay, totals }: DayHeaderProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const total = totals?.totals.get(day);

  return (
    <div className="-mx-2 flex items-baseline gap-2 rounded-lg bg-zinc-100 px-2 py-1.5 text-sm text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-200">
      <h3 className="font-medium">{format.day(day)}</h3>
      {listDay && shown < listDay.count && (
        <span className="text-xs text-zinc-500">
          {t("transactions.dayPartlyShown", { shown, matching: listDay.count })}
        </span>
      )}
      {totals && total !== undefined && (
        <span className={`ml-auto text-base font-semibold tabular-nums ${totalClass(total)}`}>
          {total > 0 && "+"}
          {format.money(total, totals.currency)}
        </span>
      )}
    </div>
  );
}

type DayTotals = NonNullable<ReturnType<typeof useDayTotals>>;

type RowProps = {
  accounts: Account[];
  categories: Category[];
  outsiders: Outsiders;
  seenFrom: SeenFrom | undefined;
};

// No edit, delete or move for the whole group: a slip there would hit every unit.
function Units({ units, ...row }: RowProps & { units: NonEmpty<Transaction> }) {
  const [expanded, setExpanded] = useState(false);
  const [first] = units;
  const creator = useCreator(first);
  if (units.length === 1) return <TransactionRow transaction={first} {...row} />;
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        <TransactionSummary transaction={first} count={units.length} creator={creator} {...row} />
        <Chevron aria-hidden className="size-4 shrink-0 text-zinc-500" />
      </button>
      {expanded && (
        <ul className="ml-4 flex flex-col border-l border-zinc-200 pl-2 dark:border-zinc-700">
          {units.map((transaction) => (
            <li key={transaction.id}>
              <TransactionRow transaction={transaction} {...row} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function TransactionRow({ transaction, ...row }: RowProps & { transaction: Transaction }) {
  const location = useLocation();
  const creator = useCreator(transaction);

  return (
    <Link
      to={`/transactions/${transaction.id}`}
      state={openedFrom(location)}
      className="flex min-h-14 items-center gap-3 rounded-lg px-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
    >
      <TransactionSummary transaction={transaction} creator={creator} {...row} />
    </Link>
  );
}

// Who added it matters only where others could have.
function useCreator(transaction: Transaction): string | undefined {
  const { data: users = [] } = useUsers();
  const { data: spaces = [] } = useSpaces();
  const shared = spaces.some(
    (space) => transaction.space_ids.includes(space.id) && !isPrivate(space),
  );
  return shared ? displayNameOf(users, transaction.created_by) : undefined;
}

type TransactionSummaryProps = {
  transaction: Transaction;
  accounts: Account[];
  categories: Category[];
  outsiders: Outsiders;
  seenFrom?: SeenFrom;
  creator?: string | null;
  // Stands for that many identical transactions.
  count?: number;
};

export function TransactionSummary({
  transaction,
  accounts,
  categories,
  outsiders,
  seenFrom,
  creator = null,
  count = 1,
}: TransactionSummaryProps) {
  const { t } = useTranslation();
  const money = useMoney();
  const category = categories.find(({ id }) => id === transaction.category_id);
  const counterparty = outsiders.counterparties.find(
    ({ id }) => id === transaction.counterparty_id,
  );
  const contributor = outsiders.contributors.find(({ id }) => id === transaction.contributor_id);
  const otherSide = counterparty ?? category ?? contributor;
  // A forgiven debt has both, and says which built-in category it went to.
  const forgiveness = counterparty && category ? category.name : null;
  const nameOf = (id: string | null) =>
    id === null
      ? t("transactions.anotherSpace")
      : (accounts.find((account) => account.id === id)?.name ?? "");
  const accountId = transaction.from_account_id ?? transaction.to_account_id;
  // What a contributor paid has no account: it says who paid instead.
  const where =
    transaction.type === "paid_by"
      ? t("transactions.paidByName", { name: contributor?.name ?? "" })
      : otherSide
        ? nameOf(accountId)
        : `${nameOf(transaction.from_account_id)} → ${nameOf(transaction.to_account_id)}`;
  const one = shownAmount(transaction, seenFrom);
  const amount = { ...one, amount: one.amount * count };
  const label = transactionLabel(transaction, { categories, ...outsiders }, t);

  return (
    <>
      {counterparty && <CounterpartyIcon color={counterparty.color} />}
      {category && !counterparty && <CategoryIcon icon={category.icon} color={category.color} />}
      {contributor && !category && <ContributorIcon color={contributor.color} />}
      {!otherSide && (
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200"
        >
          <ArrowLeftRight className="size-4" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">
          {count === 1 ? label : t("transactions.units", { label, units: count })}
        </span>
        <span className="truncate text-sm text-zinc-500">
          {[
            forgiveness,
            otherSide && transaction.title !== null ? otherSide.name : null,
            where,
            creator,
          ]
            .filter((part) => part)
            .join(" · ")}
        </span>
      </span>
      <span className={`font-medium tabular-nums ${amountClassOf(transaction.type, amount)}`}>
        {plusSign(amount.direction)}
        {money(signedAmount(amount), amount.currency)}
      </span>
    </>
  );
}

// A list of one account's or one counterparty's transactions shows them as seen from it.
function seenFrom({ accountIds, counterpartyIds }: TransactionFilter): SeenFrom | undefined {
  const [accountId] = accountIds?.length === 1 ? accountIds : [];
  if (accountId) return { kind: "account", id: accountId };
  const [counterpartyId] = counterpartyIds?.length === 1 ? counterpartyIds : [];
  if (counterpartyId) return { kind: "counterparty", id: counterpartyId };
  return undefined;
}

function plusSign(direction: ShownAmount["direction"]): string {
  switch (direction) {
    case "in":
      return "+";
    case "out":
    case "between":
      return "";
  }
}

// Money lent or paid back is gray, like a transfer: neither earned nor spent. So is money chipped in
// by a contributor or given back to one.
function amountClassOf(type: TransactionType | null, { direction }: ShownAmount): string {
  switch (type) {
    case "given":
    case "received":
    case "chipped_in":
    case "given_back":
      return amountClass.between;
    case "expense":
    case "refund":
    case "income":
    case "transfer":
    case "forgave":
    case "forgiven":
    case "paid_by":
    case null:
      return amountClass[direction];
  }
}

// Already newest first, so each day's transactions keep their order.
function byDay(transactions: Transaction[]) {
  const days: { day: string; transactions: Transaction[] }[] = [];
  for (const transaction of transactions) {
    const last = days.at(-1);
    if (last?.day === transaction.date) last.transactions.push(transaction);
    else days.push({ day: transaction.date, transactions: [transaction] });
  }
  return days;
}

// A day's transactions that no part of a row tells apart, in the order the first of each appears.
function alike(transactions: Transaction[]): NonEmpty<Transaction>[] {
  return [...groupBy(transactions, rowKey).values()].filter(isNonEmpty);
}

function rowKey(transaction: Transaction): string {
  return JSON.stringify([
    transaction.type,
    transaction.from_account_id,
    transaction.from_amount,
    transaction.from_currency,
    transaction.to_account_id,
    transaction.to_amount,
    transaction.to_currency,
    transaction.category_id,
    transaction.counterparty_id,
    transaction.contributor_id,
    transaction.contributor_amount,
    transaction.contributor_currency,
    transaction.debt_amount,
    transaction.debt_currency,
    transaction.gift,
    transaction.one_sided,
    transaction.title,
    transaction.note,
    transaction.created_by,
    transaction.space_ids.toSorted(),
  ]);
}

function totalClass(total: number): string {
  if (total > 0) return amountClass.in;
  if (total < 0) return amountClass.out;
  return "";
}

const amountClass = {
  in: "text-emerald-700 dark:text-emerald-400",
  out: "text-red-600 dark:text-red-400",
  between: "text-zinc-500",
};
