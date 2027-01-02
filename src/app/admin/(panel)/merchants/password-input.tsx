import type { ComponentProps } from "react";

/** autoComplete tells the browser's password manager whether to fill a password in or offer one. */
export function PasswordInput(
  props: ComponentProps<"input"> & { autoComplete: "current-password" | "new-password" },
) {
  return <input {...props} type="password" dir="ltr" required />;
}
