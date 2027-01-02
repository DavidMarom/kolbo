import type { Theme } from "./themes";

/** The Sections that are made from the catalog. Each is in the homepage once. */
export const catalogSections = ["hero", "deals", "products", "categories"] as const;
export type CatalogSection = (typeof catalogSections)[number];

/** One that the Merchant wrote. Its id only tells it from the others. */
export type TextSection = {
  kind: "text";
  id: string;
  visible: boolean;
  title: string;
  text: string;
};
export type HomeSection = { kind: CatalogSection; visible: boolean } | TextSection;

const defaultOrder: Record<Theme, readonly CatalogSection[]> = {
  quiet: ["hero", "deals", "products", "categories"],
  colorful: ["hero", "deals", "categories", "products"],
  catalog: ["hero", "deals", "products", "categories"],
};

/** The Sections in the Merchant's order, or in the Theme's own (null) until they arrange them. */
export function homeSections(saved: HomeSection[] | null, theme: Theme): HomeSection[] {
  const sections = saved ?? [];
  // A Section that a later version of Kolbo adds isn't in what was saved before it.
  const missing = defaultOrder[theme].filter((kind) => !sections.some((s) => s.kind === kind));
  return [...sections, ...missing.map((kind) => ({ kind, visible: true }))];
}

/** Only the catalog Theme has the deals. */
export function isInTheme({ kind }: HomeSection, theme: Theme): boolean {
  return kind !== "deals" || theme === "catalog";
}

/** The catalog Theme keeps the Categories at the side, so they have no place in its order. */
export function isMovable(section: HomeSection, theme: Theme): boolean {
  return isInTheme(section, theme) && !(theme === "catalog" && section.kind === "categories");
}

export const sectionId = (section: HomeSection) =>
  section.kind === "text" ? section.id : section.kind;

/** Moves a Section one place up or down, past any that have no place in the Theme's order. */
export function moveSection(
  sections: HomeSection[],
  id: string,
  step: -1 | 1,
  theme: Theme,
): HomeSection[] {
  const from = sections.findIndex((section) => sectionId(section) === id);
  let to = from + step;
  while (sections[to] && !isMovable(sections[to]!, theme)) to += step;
  if (from < 0 || !sections[to]) return sections;
  const moved = sections.filter((_, index) => index !== from);
  moved.splice(to, 0, sections[from]!);
  return moved;
}

const MAX_TEXT_SECTIONS = 20;
const MAX_TITLE_LENGTH = 100;
const MAX_TEXT_LENGTH = 5_000;

export type HomeErrors = {
  /** An error that isn't about one Section. */
  general?: string;
  /** By the id of a text Section. */
  sections: Record<string, { title?: string; text?: string }>;
};

/** Checks what the form sent, as JSON. Returns either the Sections or what is wrong with them. */
export function parseHomeSections(
  value: unknown,
  { theme, hasBanner }: { theme: Theme; hasBanner: boolean },
): { sections: HomeSection[]; errors?: undefined } | { sections?: undefined; errors: HomeErrors } {
  const sections = readSections(value);
  if (!sections) {
    return { errors: { general: "משהו השתבש. כדאי לרענן את העמוד ולנסות שוב.", sections: {} } };
  }
  const errors: HomeErrors = { sections: {} };
  const texts = sections.filter((section) => section.kind === "text");
  for (const { id, title, text } of texts) {
    const problem: HomeErrors["sections"][string] = {};
    if (!title && !text) problem.title = "צריך למלא כותרת או טקסט, או למחוק את האזור.";
    if (title.length > MAX_TITLE_LENGTH) {
      problem.title = `הכותרת יכולה להכיל עד ${MAX_TITLE_LENGTH} תווים.`;
    }
    if (text.length > MAX_TEXT_LENGTH) {
      problem.text = `הטקסט יכול להכיל עד ${MAX_TEXT_LENGTH.toLocaleString("he-IL")} תווים.`;
    }
    if (problem.title || problem.text) errors.sections[id] = problem;
  }
  // The catalog Theme has no Featured Product, so without a Homepage Banner its big image is empty.
  const shows = (section: HomeSection) =>
    section.visible &&
    isInTheme(section, theme) &&
    (section.kind !== "hero" || theme !== "catalog" || hasBanner);
  if (texts.length > MAX_TEXT_SECTIONS) {
    errors.general = `אפשר להוסיף עד ${MAX_TEXT_SECTIONS} אזורי טקסט.`;
  } else if (!sections.some(shows)) {
    errors.general = "צריך להשאיר לפחות אזור אחד מוצג, כדי שעמוד הבית לא יהיה ריק.";
  }
  if (errors.general || Object.keys(errors.sections).length > 0) return { errors };
  return { sections };
}

/** Undefined when it isn't what the form sends. */
function readSections(value: unknown): HomeSection[] | undefined {
  let list: unknown;
  try {
    list = JSON.parse(String(value));
  } catch {
    return undefined;
  }
  if (!Array.isArray(list)) return undefined;
  const sections: HomeSection[] = [];
  for (const item of list as unknown[]) {
    if (typeof item !== "object" || item === null) return undefined;
    const { kind, id, visible, title, text } = item as Record<string, unknown>;
    if (typeof visible !== "boolean") return undefined;
    if (kind === "text") {
      if (typeof id !== "string" || !/^[\w-]{1,40}$/.test(id)) return undefined;
      if (typeof title !== "string" || typeof text !== "string") return undefined;
      sections.push({ kind, id, visible, title: title.trim(), text: text.trim() });
    } else {
      const known = catalogSections.find((name) => name === kind);
      if (!known) return undefined;
      sections.push({ kind: known, visible });
    }
  }
  const ids = new Set(sections.map(sectionId));
  return ids.size === sections.length ? sections : undefined;
}
