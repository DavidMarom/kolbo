export type SettingsFormValues = { name: string };
export type SettingsFormErrors = Partial<Record<"name" | "logo", string>>;

/** The name is null when the Merchant left it empty. */
export type SettingsInput = { name: string | null };

export function readSettingsForm(formData: FormData): SettingsFormValues {
  const name = formData.get("name");
  return { name: typeof name === "string" ? name.trim() : "" };
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseSettings(
  values: SettingsFormValues,
):
  { input: SettingsInput; errors?: undefined } | { input?: undefined; errors: SettingsFormErrors } {
  if (values.name.length > 60) return { errors: { name: "שם החנות יכול להכיל עד 60 תווים." } };
  return { input: { name: values.name || null } };
}
