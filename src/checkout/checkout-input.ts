const fields = [
  "shippingMethodId",
  "name",
  "phone",
  "email",
  "city",
  "street",
  "addressDetails",
  "postalCode",
  "taxId",
  "note",
] as const;

type CheckoutField = (typeof fields)[number];
export type CheckoutFormValues = Record<CheckoutField, string>;
export type CheckoutFormErrors = Partial<Record<CheckoutField, string>>;

/** The Customer's details, named as in the orders table. */
export type CheckoutDetails = {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerTaxId: string | null;
  deliveryCity: string | null;
  deliveryStreet: string | null;
  deliveryDetails: string | null;
  deliveryPostalCode: string | null;
  note: string | null;
};

const MAX_LENGTH: Partial<Record<CheckoutField, number>> = {
  name: 100,
  email: 254,
  city: 100,
  street: 200,
  addressDetails: 200,
  note: 1000,
};

export function readCheckoutForm(formData: FormData): CheckoutFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  return Object.fromEntries(fields.map((field) => [field, text(field)])) as CheckoutFormValues;
}

/**
 * Reads an Israeli phone number, such as "050-123-4567" or "+972 50 123 4567", to digits only:
 * "0501234567". Order lookup by phone must read the number with this too, so that they match.
 */
export function parsePhone(input: string): string | undefined {
  const digits = input
    .replace(/[^\d+]/g, "")
    .replace(/^(?:\+|00)?972(?:0(?=\d{8,9}$))?/, "0");
  return /^0(?:[23489]\d{7}|[57]\d{8})$/.test(digits) ? digits : undefined;
}

/** Reads a ת.ז. or a ח.פ. to its 9 digits. Both end with the same kind of check digit. */
export function parseTaxId(input: string): string | undefined {
  const digits = input.replace(/[\s-]/g, "");
  if (!/^\d{5,9}$/.test(digits)) return undefined;
  const id = digits.padStart(9, "0");
  const sum = [...id].reduce((total, digit, index) => {
    const product = Number(digit) * (index % 2 === 0 ? 1 : 2);
    return total + (product > 9 ? product - 9 : product);
  }, 0);
  return sum > 0 && sum % 10 === 0 ? id : undefined;
}

/**
 * Checks what the Customer typed. Returns either the details with the chosen Shipping Method, or an
 * error for each wrong field. The address is ignored for self-pickup.
 */
export function parseCheckout<Method extends { id: string; isSelfPickup: boolean }>(
  values: CheckoutFormValues,
  shippingMethods: Method[],
):
  | { details: CheckoutDetails; shippingMethod: Method; errors?: undefined }
  | { details?: undefined; shippingMethod?: undefined; errors: CheckoutFormErrors } {
  const errors: CheckoutFormErrors = {};

  const shippingMethod = shippingMethods.find(({ id }) => id === values.shippingMethodId);
  if (!shippingMethod) errors.shippingMethodId = "צריך לבחור איך לקבל את ההזמנה.";
  const needsAddress = !!shippingMethod && !shippingMethod.isSelfPickup;

  if (!values.name) errors.name = "צריך למלא שם מלא.";
  const phone = parsePhone(values.phone);
  if (!phone) errors.phone = "צריך למלא מספר טלפון ישראלי, למשל 050-1234567.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "צריך למלא כתובת מייל, למשל name@example.com.";
  }
  if (needsAddress) {
    if (!values.city) errors.city = "צריך למלא עיר או יישוב.";
    if (!values.street) errors.street = "צריך למלא רחוב ומספר בית.";
    if (values.postalCode && !/^\d{7}$/.test(values.postalCode)) {
      errors.postalCode = "המיקוד צריך להכיל 7 ספרות. אפשר גם להשאיר ריק.";
    }
  }
  const taxId = values.taxId ? parseTaxId(values.taxId) : null;
  if (taxId === undefined) {
    errors.taxId = "המספר לא תקין. כדאי לבדוק את הספרות, או להשאיר ריק.";
  }
  for (const [field, max] of Object.entries(MAX_LENGTH) as [CheckoutField, number][]) {
    const isAddress = field === "city" || field === "street" || field === "addressDetails";
    if (isAddress && !needsAddress) continue;
    if (values[field].length > max) errors[field] = `אפשר למלא כאן עד ${max} תווים.`;
  }

  if (!shippingMethod || !phone || taxId === undefined || Object.keys(errors).length > 0) {
    return { errors };
  }
  const address = (value: string) => (needsAddress && value ? value : null);
  return {
    shippingMethod,
    details: {
      customerName: values.name,
      customerPhone: phone,
      customerEmail: values.email,
      customerTaxId: taxId,
      deliveryCity: address(values.city),
      deliveryStreet: address(values.street),
      deliveryDetails: address(values.addressDetails),
      deliveryPostalCode: address(values.postalCode),
      note: values.note || null,
    },
  };
}
