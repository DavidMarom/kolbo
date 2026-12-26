/** A saved option or value has an id. One that the Merchant just added doesn't. */
export type OptionInput = {
  id?: string;
  name: string;
  values: { id?: string; value: string }[];
};

/** Keeps the Variants form usable. */
export const MAX_VARIANTS = 100;
const MAX_LENGTH = 50;

export function countVariants(options: { values: unknown[] }[]): number {
  return options.reduce((count, { values }) => count * values.length, 1);
}

/** Every combination of one value from each list, in order. No lists give one empty combination. */
export function combine<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>(
    (partial, list) => partial.flatMap((combination) => list.map((item) => [...combination, item])),
    [[]],
  );
}

/**
 * Checks the options that the Merchant defined, sent as JSON. Fields left empty are dropped. No
 * options at all is fine: the Product goes back to one default Variant.
 */
export function parseOptions(
  json: string,
): { options: OptionInput[]; error?: undefined } | { options?: undefined; error: string } {
  const options = readOptions(json).filter(({ name, values }) => name || values.length > 0);

  for (const { name, values } of options) {
    if (!name) return { error: "צריך למלא שם לכל אפשרות, למשל מידה." };
    if (values.length === 0) return { error: `צריך להוסיף לפחות ערך אחד לאפשרות "${name}".` };
    if ([name, ...values.map(({ value }) => value)].some((text) => text.length > MAX_LENGTH)) {
      return { error: `שם של אפשרות או ערך יכול להכיל עד ${MAX_LENGTH} תווים.` };
    }
    const repeated = firstRepeated(values.map(({ value }) => value));
    if (repeated) return { error: `הערך "${repeated}" מופיע פעמיים באפשרות "${name}".` };
  }
  const repeated = firstRepeated(options.map(({ name }) => name));
  if (repeated) return { error: `האפשרות "${repeated}" מופיעה פעמיים.` };

  const count = countVariants(options);
  if (count > MAX_VARIANTS) {
    return { error: `יש ${count} שילובים, ואפשר עד ${MAX_VARIANTS}. צריך להסיר חלק מהערכים.` };
  }
  return { options };
}

function readOptions(json: string): OptionInput[] {
  const list = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value) ? value.filter((item) => typeof item === "object" && item !== null) : [];
  const text = (value: unknown) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  const id = (value: unknown) => (typeof value === "string" ? value : undefined);

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    parsed = [];
  }
  return list(parsed).map((option) => ({
    id: id(option.id),
    name: text(option.name),
    values: list(option.values)
      .map((value) => ({ id: id(value.id), value: text(value.value) }))
      .filter(({ value }) => value),
  }));
}

function firstRepeated(names: string[]): string | undefined {
  return names.find((name, index) => names.indexOf(name) !== index);
}
