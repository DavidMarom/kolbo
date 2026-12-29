import type { TranzilaConfig } from "./tranzila";

/** What the form shows again after an error. The secret isn't sent back to the browser. */
export type PaymentFormValues = { terminal: string; appKey: string };
export type PaymentFormErrors = Partial<Record<keyof TranzilaConfig, string>>;

/** An empty secret means the one that is already saved. */
export type PaymentInput = PaymentFormValues & { secret: string | undefined };

export const SECRET_NEEDED = "צריך למלא את המפתח הסודי.";
/** The secret belongs to the app key, so a new app key can't go with the secret of the old one. */
export const SECRET_NEEDED_AGAIN = "החלפת את מפתח ה-API, ולכן צריך למלא גם את המפתח הסודי שלו.";

const labels = { terminal: "שם המסוף", appKey: "מפתח ה-API", secret: "המפתח הסודי" };

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parsePaymentForm(formData: FormData): {
  values: PaymentFormValues;
  input?: PaymentInput;
  errors?: PaymentFormErrors;
} {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  const values = { terminal: text("terminal"), appKey: text("appKey") };
  const secret = text("secret");

  const errors: PaymentFormErrors = {};
  if (!values.terminal) errors.terminal = "צריך למלא את שם המסוף.";
  if (!values.appKey) errors.appKey = "צריך למלא את מפתח ה-API.";
  for (const [field, value] of Object.entries({ ...values, secret })) {
    // The keys go into HTTP headers, which can't hold Hebrew or spaces.
    if (value && !/^[\x21-\x7e]{1,300}$/.test(value)) {
      const name = field as keyof typeof labels;
      errors[name] = `${labels[name]} יכול להכיל רק אותיות באנגלית, ספרות וסימנים, בלי רווחים.`;
    }
  }
  if (Object.keys(errors).length > 0) return { values, errors };
  return { values, input: { ...values, secret: secret || undefined } };
}
