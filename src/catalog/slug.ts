const MAX_LENGTH = 80;

/** Makes a Hebrew slug from a name: "חולצה כחולה" becomes "חולצה-כחולה". May return "". */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\p{M}'"׳״]/gu, "") // Niqqud and quote marks, which sit inside words (ז'קט, מנכ"ל).
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .slice(0, MAX_LENGTH)
    .replace(/^-+|-+$/g, "");
}

/**
 * Calls `attempt` with one slug after another until it returns a value: the slug that the Merchant
 * chose and no other, or one made from the name, with a number if it's taken: חולצה, חולצה-2.
 */
export async function trySlugs<T>(
  input: { name: string; slug: string | undefined },
  fallback: string,
  attempt: (slug: string) => Promise<T | undefined>,
): Promise<T | undefined> {
  const base = input.slug ?? (slugify(input.name) || fallback);
  for (let number = 1; ; number++) {
    const result = await attempt(number === 1 ? base : `${base}-${number}`);
    if (result !== undefined || input.slug) return result;
  }
}
