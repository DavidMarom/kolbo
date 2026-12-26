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
