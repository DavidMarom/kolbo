import { parsePrice } from "@/catalog/price";

export type CouponFormValues = {
  code: string;
  kind: string;
  /** Percent or shekels, by the kind. */
  discount: string;
  lastDay: string;
  maxUses: string;
};
export type CouponFormErrors = Partial<Record<"code" | "discount" | "lastDay" | "maxUses", string>>;

export type CouponInput = {
  code: string;
  discountPercent: number | null;
  discountAmount: number | null;
  /** Null when it never ends. */
  lastDay: string | null;
  /** Null when there is no limit. */
  maxUses: number | null;
};

export const MAX_CODE_LENGTH = 30;

/** Customers type a code in any case, and may copy spaces around it. */
export const normalizeCode = (code: string) => code.trim().normalize("NFC").toUpperCase();

export function readCouponForm(formData: FormData): CouponFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    code: text("code"),
    kind: text("kind") === "amount" ? "amount" : "percent",
    discount: text("discount"),
    lastDay: text("lastDay"),
    maxUses: text("maxUses"),
  };
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseCoupon(
  values: CouponFormValues,
): { input: CouponInput; errors?: undefined } | { input?: undefined; errors: CouponFormErrors } {
  const errors: CouponFormErrors = {};
  const code = normalizeCode(values.code);
  if (!code) errors.code = "צריך למלא קוד.";
  else if (code.length > MAX_CODE_LENGTH) {
    errors.code = `הקוד יכול להכיל עד ${MAX_CODE_LENGTH} תווים.`;
  } else if (!/^[\p{L}\p{N}_-]+$/u.test(code)) {
    errors.code = "הקוד יכול להכיל אותיות, ספרות, מקף וקו תחתון, בלי רווחים.";
  }

  const isPercent = values.kind !== "amount";
  const discount = isPercent ? parseWhole(values.discount) : parsePrice(values.discount);
  if (isPercent && (!discount || discount > 100)) {
    errors.discount = "צריך למלא אחוז שלם, מ־1 עד 100.";
  } else if (!discount) {
    errors.discount = "צריך למלא סכום בשקלים, גדול מ־0, למשל 20.";
  }

  if (values.lastDay && !isDay(values.lastDay)) {
    errors.lastDay = "צריך לבחור תאריך, או להשאיר ריק.";
  }
  const maxUses = values.maxUses ? parseWhole(values.maxUses) : null;
  if (maxUses === undefined || maxUses === 0) {
    errors.maxUses = "צריך למלא מספר שלם, 1 לפחות, או להשאיר ריק.";
  }

  if (!discount || maxUses === undefined || Object.keys(errors).length > 0) return { errors };
  return {
    input: {
      code,
      discountPercent: isPercent ? discount : null,
      discountAmount: isPercent ? null : discount,
      lastDay: values.lastDay || null,
      maxUses,
    },
  };
}

const parseWhole = (text: string) => (/^\d{1,7}$/.test(text) ? Number(text) : undefined);

/** Whether the text is a day that exists, as a date field sends it: 2027-01-31. */
function isDay(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(text) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(text)
  );
}
