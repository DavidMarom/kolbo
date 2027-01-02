import { isUuid } from "@/db/uuid";
import { parseProductDisplay, type ProductDisplay } from "./product-display";
import {
  colorRoles,
  defaultColors,
  isColor,
  isTheme,
  themes,
  type ColorRole,
  type Theme,
  type ThemeColors,
} from "./themes";

type ColorField = `${Theme}-${ColorRole}`;

/** The form field of one color of one Theme. */
export function colorField(theme: Theme, role: ColorRole): ColorField {
  return `${theme}-${role}`;
}

const fields = [
  "name",
  "theme",
  ...themes.flatMap((theme) => colorRoles.map((role) => colorField(theme, role))),
  "productColumns",
  "productImageShape",
  "productCorners",
  "featuredProductId",
  "supportPhone",
  "supportEmail",
  "terms",
  "popupEnabled",
  "popupTitle",
  "popupText",
  "announcementEnabled",
  "announcementText",
  "announcementLink",
  "announcementColor",
] as const;

type SettingsField = (typeof fields)[number];
/** As the form sends them. The `Enabled` fields are checkboxes: "on", or empty when off. */
export type SettingsFormValues = Record<SettingsField, string>;
export type SettingsFormErrors = Partial<Record<SettingsField | "logo" | "colors", string>>;

/** What the Merchant left empty is null. */
export type SettingsInput = {
  name: string | null;
  theme: Theme;
  themeColors: ThemeColors;
  /** Null for the newest Product. */
  featuredProductId: string | null;
  supportPhone: string | null;
  supportEmail: string | null;
  terms: string | null;
  popupEnabled: boolean;
  popupTitle: string | null;
  popupText: string | null;
  announcementEnabled: boolean;
  announcementText: string | null;
  announcementLink: string | null;
  announcementColor: string;
} & ProductDisplay;

const MAX_TERMS_LENGTH = 50_000;
const MAX_POPUP_TITLE_LENGTH = 100;
const MAX_POPUP_TEXT_LENGTH = 2_000;
const MAX_ANNOUNCEMENT_LENGTH = 150;
const MAX_LINK_LENGTH = 2_000;

export function readSettingsForm(formData: FormData): SettingsFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    // Browsers send the line breaks of a textarea as \r\n.
    return typeof value === "string" ? value.replaceAll("\r\n", "\n").trim() : "";
  };
  return Object.fromEntries(fields.map((field) => [field, text(field)])) as SettingsFormValues;
}

/** The colors as the form shows them, with the Theme's own where the Merchant changed nothing. */
export function colorValues(themeColors: ThemeColors): Record<ColorField, string> {
  return Object.fromEntries(
    themes.flatMap((theme) =>
      colorRoles.map((role) => [
        colorField(theme, role),
        themeColors[theme]?.[role] ?? defaultColors[theme][role],
      ]),
    ),
  ) as Record<ColorField, string>;
}

/** Keeps only the colors that differ from the Theme's own. Undefined if one isn't a color. */
function parseColors(values: SettingsFormValues): ThemeColors | undefined {
  const themeColors: ThemeColors = {};
  for (const theme of themes) {
    for (const role of colorRoles) {
      const color = values[colorField(theme, role)].toLowerCase();
      if (!isColor(color)) return undefined;
      if (color !== defaultColors[theme][role]) {
        themeColors[theme] = { ...themeColors[theme], [role]: color };
      }
    }
  }
  return themeColors;
}

/** Also takes the short numbers that businesses have, such as *1234 and 1-800-123-456. */
function isSupportPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "").length;
  return /^[+*]?[\d\s()-]+$/.test(value) && value.length <= 30 && digits >= 3 && digits <= 15;
}

/** A path in the Store, such as /products, or the full address of a page. */
function isLink(value: string): boolean {
  if (value.length > MAX_LINK_LENGTH || /\s/.test(value)) return false;
  return /^\/(?!\/)/.test(value) || (/^https?:\/\//i.test(value) && URL.canParse(value));
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseSettings(
  values: SettingsFormValues,
):
  { input: SettingsInput; errors?: undefined } | { input?: undefined; errors: SettingsFormErrors } {
  const { name, theme, featuredProductId, supportPhone, supportEmail, terms } = values;
  const { popupEnabled, popupTitle, popupText } = values;
  const { announcementEnabled, announcementText, announcementLink } = values;
  const announcementColor = values.announcementColor.toLowerCase();
  const errors: SettingsFormErrors = {};
  if (name.length > 60) errors.name = "שם החנות יכול להכיל עד 60 תווים.";
  if (supportPhone && !isSupportPhone(supportPhone)) {
    errors.supportPhone = "צריך למלא מספר טלפון, למשל 03-1234567 או *1234, או להשאיר ריק.";
  }
  if (
    supportEmail &&
    (supportEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail))
  ) {
    errors.supportEmail = "צריך למלא כתובת מייל, למשל name@example.com, או להשאיר ריק.";
  }
  if (terms.length > MAX_TERMS_LENGTH) {
    errors.terms = `תנאי השימוש יכולים להכיל עד ${MAX_TERMS_LENGTH.toLocaleString("he-IL")} תווים.`;
  }
  if (popupTitle.length > MAX_POPUP_TITLE_LENGTH) {
    errors.popupTitle = `הכותרת יכולה להכיל עד ${MAX_POPUP_TITLE_LENGTH} תווים.`;
  }
  if (popupText.length > MAX_POPUP_TEXT_LENGTH) {
    errors.popupText = `הטקסט יכול להכיל עד ${MAX_POPUP_TEXT_LENGTH.toLocaleString("he-IL")} תווים.`;
  }
  if (popupEnabled && !popupTitle && !popupText) {
    errors.popupTitle = "כדי להציג את הפופ-אפ צריך למלא כותרת או טקסט.";
  }
  if (announcementText.length > MAX_ANNOUNCEMENT_LENGTH) {
    errors.announcementText = `ההודעה יכולה להכיל עד ${MAX_ANNOUNCEMENT_LENGTH} תווים.`;
  }
  if (announcementEnabled && !announcementText) {
    errors.announcementText = "כדי להציג את הפס צריך למלא הודעה.";
  }
  if (announcementLink && !isLink(announcementLink)) {
    errors.announcementLink =
      "צריך להדביק כתובת מלאה שמתחילה ב-https://, או כתובת בתוך החנות כמו /products, או להשאיר ריק.";
  }
  if (!isColor(announcementColor)) errors.announcementColor = "יש לבחור צבע לפס.";
  const productDisplay = parseProductDisplay(values);
  for (const field of productDisplay.invalid) errors[field] = "יש לבחור אחת מהאפשרויות.";
  const themeColors = parseColors(values);
  if (!themeColors) errors.colors = "יש לבחור צבע ראשי וצבע משני לכל ערכת עיצוב.";
  if (!isTheme(theme)) return { errors: { ...errors, theme: "יש לבחור ערכת עיצוב." } };
  if (!themeColors || Object.keys(errors).length > 0) return { errors };
  return {
    input: {
      name: name || null,
      theme,
      themeColors,
      ...productDisplay.input,
      featuredProductId: isUuid(featuredProductId) ? featuredProductId : null,
      supportPhone: supportPhone || null,
      supportEmail: supportEmail || null,
      terms: terms || null,
      popupEnabled: !!popupEnabled,
      popupTitle: popupTitle || null,
      popupText: popupText || null,
      announcementEnabled: !!announcementEnabled,
      announcementText: announcementText || null,
      announcementLink: announcementLink || null,
      announcementColor,
    },
  };
}
