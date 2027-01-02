import type { Theme } from "./themes";

/** Each has Hebrew and Latin letters, and its files are imported in src/app/(store)/fonts.ts. */
const families = {
  assistant: '"Assistant Variable", Arial, sans-serif',
  heebo: '"Heebo Variable", Arial, sans-serif',
  rubik: '"Rubik Variable", Arial, sans-serif',
  plex: '"IBM Plex Sans Hebrew", Arial, sans-serif',
  frank: '"Frank Ruhl Libre Variable", "Times New Roman", serif',
  varela: '"Varela Round", Arial, sans-serif',
  secular: '"Secular One", Arial, sans-serif',
  suez: '"Suez One", "Times New Roman", serif',
};
export type Font = keyof typeof families;

export const fontLabels: Record<Font, string> = {
  assistant: "אסיסטנט (נקי ועדין)",
  heebo: "היבו (נקי וישר)",
  rubik: "רוביק (פינות מעוגלות)",
  plex: "פלקס (טכני ומדויק)",
  frank: "פרנק רוהל (קלאסי, כמו בספר)",
  varela: "ורלה (עגול וידידותי)",
  secular: "סקולר (עבה ומודרני)",
  suez: "סואץ (עבה וקלאסי)",
};

/** What a font can be chosen for. */
export const fontRoles = ["title", "body"] as const;
export type FontRole = (typeof fontRoles)[number];

/** Text also needs a bold weight, and the last three fonts have only one. */
export const fontChoices: Record<FontRole, readonly Font[]> = {
  title: ["assistant", "heebo", "rubik", "plex", "frank", "varela", "secular", "suez"],
  body: ["assistant", "heebo", "rubik", "plex", "frank"],
};

/** The fonts that each Theme comes with. */
export const defaultFonts: Record<Theme, Record<FontRole, Font>> = {
  quiet: { title: "frank", body: "assistant" },
  colorful: { title: "rubik", body: "rubik" },
  catalog: { title: "plex", body: "plex" },
};

/** The font if it can be chosen for the role. Otherwise null, which means the Theme's own. */
export function parseFont(role: FontRole, value: string | null): Font | null {
  return fontChoices[role].find((font) => font === value) ?? null;
}

/** The CSS variables of the storefront's two fonts. */
export function fontVariables(
  theme: Theme,
  chosen: Record<FontRole, string | null>,
): Record<string, string> {
  const family = (role: FontRole) =>
    families[parseFont(role, chosen[role]) ?? defaultFonts[theme][role]];
  return { "--title-font": family("title"), "--body-font": family("body") };
}
