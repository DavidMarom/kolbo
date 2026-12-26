import { isTheme, type Theme } from "./themes";

export type SettingsFormValues = { name: string; theme: string };
export type SettingsFormErrors = Partial<Record<"name" | "logo" | "theme", string>>;

/** The name is null when the Merchant left it empty. */
export type SettingsInput = { name: string | null; theme: Theme };

export function readSettingsForm(formData: FormData): SettingsFormValues {
  const name = formData.get("name");
  const theme = formData.get("theme");
  return {
    name: typeof name === "string" ? name.trim() : "",
    theme: typeof theme === "string" ? theme : "",
  };
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseSettings(
  values: SettingsFormValues,
):
  { input: SettingsInput; errors?: undefined } | { input?: undefined; errors: SettingsFormErrors } {
  const { name, theme } = values;
  const errors: SettingsFormErrors = {};
  if (name.length > 60) errors.name = "שם החנות יכול להכיל עד 60 תווים.";
  if (!isTheme(theme)) return { errors: { ...errors, theme: "יש לבחור ערכת עיצוב." } };
  if (errors.name) return { errors };
  return { input: { name: name || null, theme } };
}
