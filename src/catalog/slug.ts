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
