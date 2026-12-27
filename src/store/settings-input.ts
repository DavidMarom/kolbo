import { isUuid } from "@/db/uuid";
import { isTheme, type Theme } from "./themes";

const fields = ["name", "theme", "featuredProductId", "supportPhone", "supportEmail", "terms"] as const;

type SettingsField = (typeof fields)[number];
export type SettingsFormValues = Record<SettingsField, string>;
export type SettingsFormErrors = Partial<Record<SettingsField | "logo", string>>;

/** What the Merchant left empty is null. */
export type SettingsInput = {
  name: string | null;
  theme: Theme;
  /** Null for the newest Product. */
  featuredProductId: string | null;
  supportPhone: string | null;
  supportEmail: string | null;
  terms: string | null;
};

const MAX_TERMS_LENGTH = 50_000;

export function readSettingsForm(formData: FormData): SettingsFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    // Browsers send the line breaks of a textarea as \r\n.
    return typeof value === "string" ? value.replaceAll("\r\n", "\n").trim() : "";
  };
  return Object.fromEntries(fields.map((field) => [field, text(field)])) as SettingsFormValues;
}

/** Also takes the short numbers that businesses have, such as *1234 and 1-800-123-456. */
function isSupportPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "").length;
  return /^[+*]?[\d\s()-]+$/.test(value) && value.length <= 30 && digits >= 3 && digits <= 15;
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseSettings(
  values: SettingsFormValues,
):
  { input: SettingsInput; errors?: undefined } | { input?: undefined; errors: SettingsFormErrors } {
  const { name, theme, featuredProductId, supportPhone, supportEmail, terms } = values;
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
  if (!isTheme(theme)) return { errors: { ...errors, theme: "יש לבחור ערכת עיצוב." } };
  if (Object.keys(errors).length > 0) return { errors };
  return {
    input: {
      name: name || null,
      theme,
      featuredProductId: isUuid(featuredProductId) ? featuredProductId : null,
      supportPhone: supportPhone || null,
      supportEmail: supportEmail || null,
      terms: terms || null,
    },
  };
}
