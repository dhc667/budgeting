export function ChoiceTabs<Choice extends string>({
  label,
  choices,
  chosen,
  onChange,
  nameOf,
}: {
  label: string;
  choices: readonly Choice[];
  chosen: Choice;
  onChange: (choice: Choice) => void;
  nameOf: (choice: Choice) => string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800"
    >
      {choices.map((each) => (
        <button
          key={each}
          type="button"
          role="tab"
          aria-selected={each === chosen}
          onClick={() => onChange(each)}
          className="min-h-10 rounded-lg px-2 font-medium text-zinc-600 aria-selected:bg-white aria-selected:text-zinc-900 aria-selected:shadow-sm dark:text-zinc-400 dark:aria-selected:bg-zinc-900 dark:aria-selected:text-zinc-100"
        >
          {nameOf(each)}
        </button>
      ))}
    </div>
  );
}
