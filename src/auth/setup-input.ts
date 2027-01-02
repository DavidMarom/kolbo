import { MIN_PASSWORD_LENGTH } from "./passwords";

export type SetupFormValues = Record<"email" | "password" | "passwordAgain", string>;
export type SetupFormErrors = Partial<SetupFormValues>;

export function readSetupForm(formData: FormData): SetupFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value : "";
  };
  return {
    email: text("email").trim(),
    // Kept exactly as typed, because the sign-in page doesn't trim it either.
    password: text("password"),
    passwordAgain: text("passwordAgain"),
  };
}

/** Checks what the Merchant typed, and returns an error for each wrong field. */
export function checkSetupForm(values: SetupFormValues): SetupFormErrors {
  const errors: SetupFormErrors = checkNewPassword(values);
  if (values.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "צריך למלא כתובת מייל, למשל name@example.com.";
  }
  return errors;
}

/** Checks a new password that was typed twice. */
export function checkNewPassword(values: { password: string; passwordAgain: string }) {
  const errors: { password?: string; passwordAgain?: string } = {};
  if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `הסיסמה צריכה להיות באורך ${MIN_PASSWORD_LENGTH} תווים לפחות.`;
  } else if (values.passwordAgain !== values.password) {
    errors.passwordAgain = "שתי הסיסמאות לא זהות.";
  }
  return errors;
}
