/** The ready-made looks of the storefront. The first is what a Store has until the Merchant picks. */
export const themes = ["quiet", "colorful", "catalog"] as const;
export type Theme = (typeof themes)[number];
export const DEFAULT_THEME: Theme = "quiet";

export const themeLabels: Record<Theme, { name: string; description: string }> = {
  quiet: { name: "שקט", description: "תמונות גדולות, כותרות עדינות והרבה לבן." },
  colorful: { name: "צבעוני", description: "צבעים חזקים, כותרות ענקיות ופינות עגולות." },
  catalog: {
    name: "קטלוג",
    description: "הרבה מוצרים במסך אחד, קטגוריות בצד והמבצעים בראש העמוד.",
  },
};

export function isTheme(value: string): value is Theme {
  return (themes as readonly string[]).includes(value);
}

/** The two colors of a Theme that the Merchant can change, as #rrggbb. */
export const colorRoles = ["primary", "secondary"] as const;
export type ColorRole = (typeof colorRoles)[number];

/** What the Merchant changed. A color that isn't here is the Theme's own. */
export type ThemeColors = Partial<Record<Theme, Partial<Record<ColorRole, string>>>>;

/** The colors that each Theme comes with. The rest of its look is in store.module.css. */
export const defaultColors: Record<Theme, Record<ColorRole, string>> = {
  quiet: { primary: "#2b1a2e", secondary: "#dfe4ee" },
  colorful: { primary: "#2b2be0", secondary: "#ffb3cf" },
  catalog: { primary: "#0c4a4e", secondary: "#fbe3a4" },
};

export function isColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/.test(value);
}

/** Stands out in every Theme, until the Merchant picks another. */
export const DEFAULT_ANNOUNCEMENT_COLOR = "#ffe066";

/** The contrast of a color with white, as WCAG defines it: from 1 to 21. */
function contrastWithWhite(color: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05);
}

/** White or black text, whichever can be read on the color. One of them always reaches 4.5. */
export function textOn(color: string): "#ffffff" | "#000000" {
  return contrastWithWhite(color) >= 4.5 ? "#ffffff" : "#000000";
}

/**
 * The CSS variables of a Theme's two colors. Those that start with --own are set only when the
 * Merchant changed a color, and store.module.css says what a Theme has without them.
 */
export function colorVariables(theme: Theme, themeColors: ThemeColors): Record<string, string> {
  const own = themeColors[theme] ?? {};
  const { primary, secondary } = { ...defaultColors[theme], ...own };
  return {
    "--primary": primary,
    "--on-primary": textOn(primary),
    // For borders on the white page, where a very light color can't be seen.
    "--primary-line": contrastWithWhite(primary) >= 3 ? primary : "#000000",
    "--secondary": secondary,
    ...(own.primary && { "--own-primary": primary, "--own-on-primary": textOn(primary) }),
    ...(own.secondary && { "--own-on-secondary": textOn(secondary) }),
    // Only a light color can be blended into a photo without making the photo too dark.
    ...(contrastWithWhite(secondary) >= 2 && { "--own-hero-blend": "normal" }),
    ...((own.primary || own.secondary) && {
      "--own-accent": secondary,
      "--own-tile-text": "var(--ink)",
      "--own-primary-tint": `color-mix(in oklab, ${primary} 18%, white)`,
      "--own-secondary-tint": `color-mix(in oklab, ${secondary} 20%, white)`,
    }),
  };
}
