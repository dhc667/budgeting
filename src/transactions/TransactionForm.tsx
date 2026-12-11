import type { TFunction } from "i18next";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { type Account, useAccounts } from "../accounts/account-queries";
import { type Budget, useBudgets } from "../budgets/budget-queries";
import { budgetsCounting } from "../budgets/coverage";
import { type Category, useCategories } from "../categories/category-queries";
import { useContributors } from "../contributors/contributor-queries";
import type { Contributor } from "../contributors/read-contributors";
import { useCounterparties } from "../counterparties/counterparty-queries";
import { CounterpartyPicker } from "../counterparties/CounterpartyPicker";
import { wholeDebtSettledBy } from "../counterparties/owed";
import type { Counterparty } from "../counterparties/read-counterparties";
import { localToday } from "../format/days";
import { useFormat } from "../format/use-format";
import { CurrencyPicker } from "../money/CurrencyPicker";
import { useCurrencies } from "../money/currency-queries";
import { useProfile } from "../profile/profile-queries";
import type { Schedule } from "../recurring/schedule";
import { scheduleFrom } from "../recurring/schedule-form";
import { ScheduleFields } from "../recurring/ScheduleFields";
import { isPrivate } from "../spaces/space";
import { useShownSpaces } from "../spaces/space-picker";
import { type Space, useSpaces } from "../spaces/space-queries";
import { isRaisedException, refusalReason } from "../supabase/errors";
import { AmountField } from "../ui/AmountField";
import { Button } from "../ui/Button";
import { ErrorText } from "../ui/ErrorText";
import { Field } from "../ui/Field";
import { DateField } from "../ui/DateField";
import { submitWithButton } from "../ui/forms";
import { ChecklistField } from "../ui/ChecklistField";
import type { PickerOption } from "../ui/Picker";
import { TitleField } from "./TitleField";
import { AccountPicker, CategoryPicker } from "./TransactionPickers";
import {
  categoryKindOf,
  debtTypeOf,
  type Tab,
  isForgiveness,
  ruleTabs,
  tabOf,
  tabs,
} from "./transaction-tabs";
import { pickedSides, resolveSides } from "./transaction-sides";
import { DirectionChoice, TypeTabs } from "./TypeTabs";
import { type Extras, type TitleSuggestion, useTitleSuggestions } from "./transaction-queries";
import {
  type AccountDraft,
  draftOf,
  otherSideOf,
  putsMoneyIn,
  spaceKindOf,
  type TransactionDraft,
  type TransactionType,
  usesContributor,
  withAccount,
} from "./transaction-writes";

type TransactionFormProps = {
  initial: TransactionDraft;
  // Archived accounts, and those in spaces the space picker hides, are offered only if the
  // transaction already uses them.
  keptAccountIds: string[];
  // Spaces whose accounts are offered even while the space picker hides them.
  keptSpaceIds?: string[];
  submitLabel: string;
  mutation: { isPending: boolean; isSuccess: boolean; error: Error | null };
  saving: Saving;
  // Fills in all that's owed for a debt the transaction settles. Only for a new one: an edited one
  // is already part of what's owed.
  offersWholeDebt?: boolean;
  // Hears what's in the form as the user changes it, with only the amounts they typed themselves.
  onChange?: (draft: TransactionDraft) => void;
};

type Saving =
  | {
      kind: "transaction";
      // The budgets it was left out of, among those it counts toward.
      excludedBudgetIds: string[];
      onSave: (draft: TransactionDraft, extras: Extras) => void;
      // Offers to repeat it instead. Its date is then where the schedule starts, and may be ahead.
      onRepeat?: (draft: AccountDraft, schedule: Schedule, recordFirst: boolean) => void;
    }
  // A recurring transaction's, whose date is when the next one is due.
  | {
      kind: "rule";
      schedule: Schedule;
      onSave: (draft: AccountDraft, schedule: Schedule) => void;
    };

// Amounts are typed in the user's number format, so the form waits for the profile that says which.
export function TransactionForm(props: TransactionFormProps) {
  const { data: profile } = useProfile();
  const { data: currencies } = useCurrencies();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const shownSpaces = useShownSpaces();
  const { data: budgets } = useBudgets();
  const { data: counterparties } = useCounterparties();
  const { data: contributors } = useContributors();
  const { data: spaces } = useSpaces();
  if (!profile || !currencies || !accounts || !categories || !spaces || !budgets) return null;
  if (!counterparties || !contributors || !shownSpaces) return null;
  const offeredSpaceIds = [...shownSpaces.map(({ id }) => id), ...(props.keptSpaceIds ?? [])];
  const offered = accounts.filter(
    ({ id, archived, space_id }) =>
      props.keptAccountIds.includes(id) || (!archived && offeredSpaceIds.includes(space_id)),
  );
  const offeredContributors = contributors.filter(
    ({ id, space_id }) => id === props.initial.contributorId || offeredSpaceIds.includes(space_id),
  );
  return (
    <LoadedTransactionForm
      {...props}
      accounts={offered}
      categories={categories}
      counterparties={counterparties}
      contributors={offeredContributors}
      spaces={spaces.filter(
        ({ id }) =>
          offered.some(({ space_id }) => space_id === id) ||
          offeredContributors.some(({ space_id }) => space_id === id),
      )}
      budgets={budgets}
      displayCurrency={profile.display_currency}
    />
  );
}

type LoadedProps = TransactionFormProps & {
  accounts: Account[];
  categories: Category[];
  counterparties: Counterparty[];
  contributors: Contributor[];
  spaces: Space[];
  budgets: Budget[];
  displayCurrency: string;
};

function LoadedTransactionForm({
  initial,
  submitLabel,
  mutation,
  saving,
  accounts,
  categories,
  counterparties,
  contributors,
  spaces,
  budgets,
  displayCurrency,
  offersWholeDebt = false,
  onChange,
}: LoadedProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const { data: currencies = [] } = useCurrencies();
  const { data: titles = [] } = useTitleSuggestions();
  const decimalsIn = (currency: string | null | undefined) =>
    currencies.find(({ code }) => code === currency)?.decimals ?? 2;
  const decimalsOf = (accountId: string | null | undefined) =>
    decimalsIn(accounts.find(({ id }) => id === accountId)?.currency);
  const amountText = (amount: number | null, accountId: string | null | undefined) =>
    amount === null || amount <= 0 || !accountId
      ? ""
      : format.amount(amount, decimalsOf(accountId));
  const debtAmountText = (amount: number | null, currency: string | null) =>
    amount === null || amount <= 0 || currency === null
      ? ""
      : format.amount(amount, decimalsIn(currency));
  const [tab, setTab] = useState(tabOf(initial.type));
  const [refund, setRefund] = useState(initial.type === "refund");
  const [debt, setDebt] = useState(debtTypeOf(initial.type) ?? "given");
  const initialSides = pickedSides(initial);
  const offersId = (id: string) =>
    accounts.some((account) => account.id === id) ||
    contributors.some((contributor) => contributor.id === id);
  // What the Account or From picker holds, and the To picker: an account, or a contributor.
  const [fromId, setFromId] = useState(
    offersId(initialSides.from) ? initialSides.from : accounts[0]?.id,
  );
  const [toId, setToId] = useState(initialSides.to);
  const [pickedCategoryId, setPickedCategoryId] = useState(initial.categoryId);
  const [pickedCounterpartyId, setPickedCounterpartyId] = useState(initial.counterpartyId);
  // One id for every attempt, so a retry after a lost reply can't add the counterparty twice.
  const [newCounterpartyId] = useState(() => crypto.randomUUID());
  const [newCounterpartyName, setNewCounterpartyName] = useState<string | null>(null);
  const [paidIn, setPaidIn] = useState(initial.paidIn);
  const [title, setTitle] = useState(initial.title);
  // Null until the user gives one, while the form may fill one in for them.
  const [ownAmount, setOwnAmount] = useState(() => {
    if (initial.amount <= 0) return null;
    return initial.paidIn === null
      ? amountText(initial.amount, initial.accountId)
      : debtAmountText(initial.amount, initial.paidIn);
  });
  const [toAmount, setToAmount] = useState(() => amountText(initial.toAmount, initial.toAccountId));
  // Null while the debt is in the account's currency.
  const [debtCurrency, setDebtCurrency] = useState(initial.debtCurrency);
  const [debtAmount, setDebtAmount] = useState(() =>
    debtAmountText(initial.debtAmount, initial.debtCurrency),
  );
  const [date, setDate] = useState(initial.date);
  const [note, setNote] = useState(initial.note);
  const [gift, setGift] = useState(initial.gift);
  const isRule = saving.kind === "rule";
  const [repeatChecked, setRepeatChecked] = useState(isRule);
  const [excludedBudgetIds, setExcludedBudgetIds] = useState(
    saving.kind === "transaction" ? saving.excludedBudgetIds : [],
  );
  const [problem, setProblem] = useState<Problem | null>(null);

  const {
    fromContributors,
    fromAccount,
    fromContributor,
    toAccounts,
    toContributors,
    toPickedAccount,
    toContributor,
    type,
    account,
    toAccount,
    contributor,
  } = resolveSides({ tab, refund, debt, isRule, fromId, toId, accounts, contributors });
  const spaceId = account?.space_id ?? contributor?.space_id;
  // Recurring transactions don't give or receive money, nor involve contributors, yet.
  const repeats = tab !== "debt" && !usesContributor(type);
  const repeating = repeatChecked && repeats;
  const spaceKinds = spaces.map(({ id, private_owner }) => ({
    id,
    private: isPrivate({ private_owner }),
  }));
  const offersGift = putsMoneyIn(type, {
    from: spaceKindOf(account?.space_id, spaceKinds),
    to: spaceKindOf(toAccount?.space_id, spaceKinds),
  });
  // Until the user picks one, the currency of an account in the contributor's space.
  const paidCurrency =
    paidIn ??
    accounts.find(({ space_id }) => space_id === contributor?.space_id)?.currency ??
    displayCurrency;
  const paidByContributor = type === "paid_by";
  const movesMoney = type === "given" || type === "received";
  const debtExchanged = movesMoney && debtCurrency !== null && debtCurrency !== account?.currency;
  const kind = categoryKindOf(type);
  const offeredCategories = categories.filter(
    (category) =>
      category.space_id === spaceId && category.kind === kind && category.built_in === null,
  );
  const category =
    offeredCategories.find(({ id }) => id === pickedCategoryId) ??
    suggestedCategory(title, titles, offeredCategories);
  const offeredCounterparties = counterparties.filter(
    ({ space_id }) => space_id === account?.space_id,
  );
  const newCounterparty =
    newCounterpartyName === null ? null : { id: newCounterpartyId, name: newCounterpartyName };
  const existingCounterparty = offeredCounterparties.find(({ id }) => id === pickedCounterpartyId);
  const counterparty =
    pickedCounterpartyId === newCounterpartyId
      ? (newCounterparty ?? undefined)
      : existingCounterparty;
  const owed = debtExchanged
    ? undefined
    : existingCounterparty?.balances.find(({ currency }) => currency === account?.currency)?.owed;
  const wholeDebt =
    offersWholeDebt && tab === "debt" && owed !== undefined ? wholeDebtSettledBy(debt, owed) : null;
  const wholeDebtText = wholeDebt === null ? null : amountText(wholeDebt, account?.id);
  const amount = ownAmount ?? wholeDebtText ?? "";
  // Debts in other currencies than the account's that the money would settle, which the user then
  // says how much of the account's currency paid.
  const otherWholeDebts =
    offersWholeDebt && movesMoney
      ? (existingCounterparty?.balances ?? []).flatMap((balance) => {
          const settled = wholeDebtSettledBy(debt, balance.owed);
          if (balance.currency === account?.currency || settled === null) return [];
          return [{ currency: balance.currency, text: debtAmountText(settled, balance.currency) }];
        })
      : [];
  const exchanged = toAccount !== undefined && toAccount.currency !== account?.currency;
  // Money chipped in is checked for its account on saving, like a transfer for its other one.
  const ready = paidByContributor || type === "chipped_in" ? contributor !== undefined : !!account;
  const amountDecimals = paidByContributor ? decimalsIn(paidCurrency) : decimalsOf(account?.id);
  const typedAmount = ownAmount === null ? null : format.parseAmount(ownAmount, amountDecimals);
  const typedToAmount = toAccount ? format.parseAmount(toAmount, decimalsOf(toAccount.id)) : null;
  const typedDebtAmount = debtExchanged
    ? format.parseAmount(debtAmount, decimalsIn(debtCurrency))
    : null;
  const sides = {
    accountId: account?.id ?? null,
    toAccountId: toAccount?.id ?? null,
    contributorId: contributor?.id ?? null,
    paidIn: paidByContributor ? paidCurrency : null,
    gift: offersGift && gift,
  };

  useEffect(() => {
    onChange?.({
      type,
      date,
      title,
      note,
      accountId: sides.accountId,
      amount: typedAmount ?? 0,
      categoryId: pickedCategoryId,
      toAccountId: sides.toAccountId,
      toAmount: typedToAmount,
      counterpartyId: pickedCounterpartyId,
      debtCurrency: debtExchanged ? debtCurrency : null,
      debtAmount: typedDebtAmount,
      contributorId: sides.contributorId,
      paidIn: sides.paidIn,
      gift: sides.gift,
    });
  }, [
    onChange,
    type,
    date,
    title,
    note,
    sides.accountId,
    typedAmount,
    pickedCategoryId,
    sides.toAccountId,
    typedToAmount,
    pickedCounterpartyId,
    debtExchanged,
    debtCurrency,
    typedDebtAmount,
    sides.contributorId,
    sides.paidIn,
    sides.gift,
  ]);

  // Rules record transactions later, so they leave nothing out of budgets.
  const countedIn =
    tab === "expense" && !repeating && spaceId !== undefined && category
      ? budgetsCounting(budgets, {
          account: account ?? null,
          contributor: contributor ?? null,
          category,
          date,
        })
      : [];

  const chooseFrom = (id: string) => {
    const chosen =
      accounts.find((candidate) => candidate.id === id) ??
      contributors.find((candidate) => candidate.id === id);
    if (chosen?.space_id !== (fromAccount ?? fromContributor)?.space_id) {
      setPickedCategoryId(null);
      // A counterparty named in the form is added to whichever space the account is in.
      if (pickedCounterpartyId !== newCounterpartyId) setPickedCounterpartyId(null);
      if (toContributor) setToId("");
    }
    setFromId(id);
  };

  const chooseTo = (id: string) => {
    setToId(id);
    setToAmount("");
  };

  // Fills in the rest the way that transaction had it, but for when it happened and why.
  const pick = (suggestion: TitleSuggestion) => {
    const draft = draftOf(suggestion, categories);
    const picked = pickedSides(draft);
    setTitle(draft.title);
    setTab(tabOf(draft.type));
    setRefund(draft.type === "refund");
    setDebt(debtTypeOf(draft.type) ?? "given");
    if (offersId(picked.from)) setFromId(picked.from);
    setToId(picked.to);
    if (draft.paidIn !== null) setPaidIn(draft.paidIn);
    setPickedCategoryId(draft.categoryId);
    setPickedCounterpartyId(draft.counterpartyId);
    setOwnAmount(
      draft.paidIn === null
        ? amountText(draft.amount, draft.accountId)
        : debtAmountText(draft.amount, draft.paidIn),
    );
    setToAmount(amountText(draft.toAmount, draft.toAccountId));
    setDebtCurrency(draft.debtCurrency);
    setDebtAmount(debtAmountText(draft.debtAmount, draft.debtCurrency));
  };

  const save = (form: FormData, button: string | null) => {
    if (!ready) return;
    const sent = format.parseAmount(amount, amountDecimals);
    const amountReceived = exchanged
      ? format.parseAmount(toAmount, decimalsOf(toAccount.id))
      : null;
    const found = findProblem({
      type,
      amount: sent,
      account,
      category,
      counterparty,
      toAccount,
      exchanged,
      toAmount: amountReceived,
      debtExchanged,
      debtAmount: typedDebtAmount,
    });
    setProblem(found);
    if (found || sent === null) return;
    const draft = {
      type,
      date,
      title: title.trim(),
      note: note.trim(),
      amount: sent,
      categoryId: category?.id ?? null,
      toAmount: amountReceived,
      counterpartyId: counterparty?.id ?? null,
      debtCurrency: debtExchanged ? debtCurrency : null,
      debtAmount: typedDebtAmount,
      ...sides,
    };
    switch (saving.kind) {
      case "rule": {
        const ruleDraft = withAccount(draft);
        return ruleDraft && saving.onSave(ruleDraft, scheduleFrom(form, date));
      }
      case "transaction":
        if (repeating && saving.onRepeat) {
          const repeated = withAccount(draft);
          return (
            repeated && saving.onRepeat(repeated, scheduleFrom(form, date), button === "record")
          );
        }
        return saving.onSave(draft, {
          excludedBudgetIds: keptExclusions(excludedBudgetIds, countedIn, saving.excludedBudgetIds),
          newCounterparty:
            account &&
            otherSideOf(type) === "counterparty" &&
            counterparty?.id === newCounterpartyId
              ? { id: newCounterpartyId, spaceId: account.space_id, name: counterparty.name }
              : null,
        });
    }
  };

  return (
    <form onSubmit={submitWithButton(save)} className="flex flex-col gap-4">
      <TitleField value={title} onChange={setTitle} suggestions={titles} onPick={pick} />
      <TypeTabs tabs={isRule ? ruleTabs : tabs} value={tab} onChange={setTab} />
      {tab === "expense" && (
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={refund}
            onChange={(event) => setRefund(event.target.checked)}
            className="size-5"
          />
          <span className="flex flex-col">
            {t("transactions.form.refund")}
            <span className="text-xs text-zinc-500">{t("transactions.form.refundHint")}</span>
          </span>
        </label>
      )}
      {tab === "debt" && (
        <DirectionChoice
          value={debt}
          forgiveness={isForgiveness(initial.type)}
          onChange={setDebt}
        />
      )}
      <AmountField
        label={t("transactions.form.amount")}
        name="amount"
        required
        value={amount}
        decimals={amountDecimals}
        onChange={setOwnAmount}
        // So that typing replaces an amount filled in for the user rather than adding to it.
        onFocus={(event) => ownAmount === null && event.target.select()}
        placeholder={format.amount(0, amountDecimals)}
      />
      {wholeDebtText !== null && amount !== wholeDebtText && account && (
        <button
          type="button"
          onClick={() => setOwnAmount(wholeDebtText)}
          className="-mt-2 self-start text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          {t("transactions.form.wholeDebt", {
            amount: wholeDebtText,
            currency: account.currency,
          })}
        </button>
      )}
      {otherWholeDebts
        .filter(
          ({ currency, text }) =>
            !(debtExchanged && debtCurrency === currency && debtAmount === text),
        )
        .map(({ currency, text }) => (
          <button
            key={currency}
            type="button"
            onClick={() => {
              setDebtCurrency(currency);
              setDebtAmount(text);
            }}
            className="-mt-2 self-start text-sm font-medium text-emerald-700 dark:text-emerald-400"
          >
            {t("transactions.form.wholeDebt", { amount: text, currency })}
          </button>
        ))}
      <AccountPicker
        label={fromLabel(tab, refund, t)}
        accounts={accounts}
        contributors={fromContributors}
        spaces={spaces}
        value={(fromAccount ?? fromContributor)?.id ?? null}
        onChange={chooseFrom}
      />
      {paidByContributor && (
        <CurrencyPicker
          label={t("transactions.form.paidIn")}
          value={paidCurrency}
          onChange={setPaidIn}
        />
      )}
      {tab === "transfer" && (
        <AccountPicker
          label={t("transactions.form.to")}
          accounts={toAccounts}
          contributors={toContributors}
          spaces={spaces}
          value={(toPickedAccount ?? toContributor)?.id ?? null}
          onChange={chooseTo}
        />
      )}
      {kind !== null && (
        <CategoryPicker
          categories={offeredCategories}
          value={category?.id ?? null}
          onChange={setPickedCategoryId}
        />
      )}
      {tab === "debt" && (
        <CounterpartyPicker
          counterparties={offeredCounterparties}
          named={newCounterparty}
          value={counterparty?.id ?? null}
          onChange={setPickedCounterpartyId}
          onName={(name) => {
            setNewCounterpartyName(name);
            setPickedCounterpartyId(newCounterpartyId);
          }}
        />
      )}
      {movesMoney && account && debtCurrency === null && (
        <button
          type="button"
          onClick={() => setDebtCurrency(account.currency)}
          className="-mt-2 self-start text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          {t("transactions.form.otherCurrency")}
        </button>
      )}
      {movesMoney && debtCurrency !== null && (
        <>
          <CurrencyPicker
            label={t("transactions.form.debtIn")}
            value={debtCurrency}
            onChange={setDebtCurrency}
          />
          {debtExchanged && (
            <AmountField
              label={t("transactions.form.debtAmount")}
              hint={t("transactions.form.debtAmountHint", { currency: debtCurrency })}
              name="debtAmount"
              required
              value={debtAmount}
              decimals={decimalsIn(debtCurrency)}
              onChange={setDebtAmount}
              placeholder={format.amount(0, decimalsIn(debtCurrency))}
            />
          )}
          <button
            type="button"
            onClick={() => {
              setDebtCurrency(null);
              setDebtAmount("");
            }}
            className="-mt-2 self-start text-sm font-medium text-emerald-700 dark:text-emerald-400"
          >
            {t("transactions.form.sameCurrency")}
          </button>
        </>
      )}
      {tab === "transfer" && exchanged && (
        <AmountField
          label={t("transactions.form.amountReceived")}
          hint={t("transactions.form.amountReceivedHint", { currency: toAccount.currency })}
          name="toAmount"
          required
          value={toAmount}
          decimals={decimalsOf(toAccount.id)}
          onChange={setToAmount}
          placeholder={format.amount(0, decimalsOf(toAccount.id))}
        />
      )}
      {offersGift && (
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={gift}
            onChange={(event) => setGift(event.target.checked)}
            className="size-5"
          />
          <span className="flex flex-col">
            {t("transactions.form.gift")}
            <span className="text-xs text-zinc-500">{t("transactions.form.giftHint")}</span>
          </span>
        </label>
      )}
      {saving.kind === "transaction" && saving.onRepeat && repeats && (
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={repeatChecked}
            onChange={(event) => setRepeatChecked(event.target.checked)}
            className="size-5"
          />
          <span className="flex flex-col">
            {t("recurring.form.repeat")}
            <span className="text-xs text-zinc-500">{t("recurring.form.repeatHint")}</span>
          </span>
        </label>
      )}
      <DateField
        label={dateLabel(isRule, repeating, t)}
        name="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        max={repeating ? undefined : localToday()}
        required
      />
      {repeating && (
        <ScheduleFields initial={saving.kind === "rule" ? saving.schedule : null} startsOn={date} />
      )}
      {countedIn.length > 0 && (
        <ChecklistField
          label={t("transactions.form.leftOutOf")}
          groups={[{ heading: null, options: countedIn.map(budgetOption) }]}
          value={excludedBudgetIds}
          onChange={setExcludedBudgetIds}
          none={t("transactions.form.countedInAll")}
          several={(count) => t("transactions.form.leftOutOfSome", { count })}
        />
      )}
      <Field
        label={t("transactions.form.note")}
        name="note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        autoComplete="off"
      />
      {problem && (
        <ErrorText>{problemMessage(problem, t, format.amount(123456, amountDecimals))}</ErrorText>
      )}
      {mutation.error && <ErrorText>{saveErrorMessage(mutation.error, t)}</ErrorText>}
      {mutation.isSuccess && (
        <p className="text-sm text-emerald-600">{t("transactions.form.saved")}</p>
      )}
      {repeating && !isRule ? (
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            value="record"
            disabled={mutation.isPending || !ready || date > localToday()}
          >
            {t("recurring.form.saveAndRepeat")}
          </Button>
          <Button
            type="submit"
            variant="secondary"
            value="later"
            disabled={mutation.isPending || !ready}
          >
            {t("recurring.form.repeatFromThen")}
          </Button>
        </div>
      ) : (
        <Button type="submit" disabled={mutation.isPending || !ready} className="self-start">
          {submitLabel}
        </Button>
      )}
    </form>
  );
}

// One left out of a budget it no longer counts toward stays left out, rather than its History saying
// it counts again, and stays out should the transaction come back to it.
function keptExclusions(excluded: string[], countedIn: Budget[], stored: string[]): string[] {
  return excluded.filter(
    (id) => countedIn.some((budget) => budget.id === id) || stored.includes(id),
  );
}

function budgetOption(budget: Budget): PickerOption {
  return {
    id: budget.id,
    label: budget.name,
    content: <span className="flex-1 truncate">{budget.name}</span>,
  };
}

// The latest category this user gave the same title, among those the form offers.
function suggestedCategory(
  title: string,
  titles: TitleSuggestion[],
  offered: Category[],
): Category | undefined {
  const wanted = title.trim().toLowerCase();
  if (wanted === "") return undefined;
  return titles
    .filter((suggestion) => suggestion.title.toLowerCase() === wanted)
    .map(({ category_id }) => offered.find(({ id }) => id === category_id))
    .find((category) => category !== undefined);
}

type ProblemInput = {
  type: TransactionType;
  amount: number | null;
  account: Account | undefined;
  category: Category | undefined;
  counterparty: { id: string } | undefined;
  toAccount: Account | undefined;
  exchanged: boolean;
  toAmount: number | null;
  debtExchanged: boolean;
  debtAmount: number | null;
};

function findProblem({
  type,
  amount,
  account,
  category,
  counterparty,
  toAccount,
  exchanged,
  toAmount,
  debtExchanged,
  debtAmount,
}: ProblemInput): Problem | null {
  if (amount === null || amount <= 0) return "amount";
  switch (otherSideOf(type)) {
    // Money chipped in names its account in the To picker.
    case "contributor":
      return account ? null : "toAccount";
    case "category":
      return category ? null : "category";
    case "counterparty":
      if (!counterparty) return "counterparty";
      if (debtExchanged && (debtAmount === null || debtAmount <= 0)) return "debtAmount";
      return null;
    case "toAccount":
      if (!toAccount) return "toAccount";
      if (exchanged && (toAmount === null || toAmount <= 0)) return "toAmount";
      return null;
  }
}

function problemMessage(problem: Problem, t: TFunction, example: string): string {
  switch (problem) {
    case "amount":
    case "toAmount":
    case "debtAmount":
      return t("transactions.errors.amount", { example });
    case "category":
      return t("transactions.errors.category");
    case "counterparty":
      return t("transactions.errors.counterparty");
    case "toAccount":
      return t("transactions.errors.toAccount");
  }
}

function saveErrorMessage(error: Error, t: TFunction): string {
  if (refusalReason(error) === "more_than_owed") return t("transactions.errors.moreThanOwed");
  if (isRaisedException(error)) return t("transactions.errors.saveRefused");
  return t("transactions.errors.saveFailed");
}

function fromLabel(tab: Tab, refund: boolean, t: TFunction): string {
  switch (tab) {
    case "transfer":
      return t("transactions.form.from");
    case "expense":
      return refund ? t("transactions.form.account") : t("transactions.form.paidFrom");
    case "income":
    case "debt":
      return t("transactions.form.account");
  }
}

function dateLabel(isRule: boolean, repeating: boolean, t: TFunction): string {
  if (isRule) return t("recurring.form.nextDue");
  return repeating ? t("recurring.form.startsOn") : t("transactions.form.date");
}

type Problem = "amount" | "category" | "counterparty" | "toAccount" | "toAmount" | "debtAmount";
