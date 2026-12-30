import { createHmac, randomBytes } from "node:crypto";
import { priceToInput } from "@/catalog/price";

// Tranzila, the Payment Clearing Provider. Nothing here touches the database.
// Hosted page: https://docs.tranzila.com/docs/payments-and-billing/iframe-integration-directng
// API: https://docs.tranzila.com/docs/payments-and-billing/authentication

const API = "https://api.tranzila.com";
const TIMEOUT_MS = 10_000;

/**
 * All three are needed, even though the hosted page opens with the terminal alone: without the keys
 * a payment can't be checked, so a Customer could be charged for an Order that never becomes Paid.
 */
export type TranzilaConfig = { terminal: string; appKey: string; secret: string };

/** What the env variables set, if they are all set. findTranzilaConnection() says what is in use. */
export function readTranzilaEnv(): TranzilaConfig | undefined {
  const terminal = process.env.TRANZILA_TERMINAL?.trim();
  const appKey = process.env.TRANZILA_APP_KEY?.trim();
  const secret = process.env.TRANZILA_SECRET?.trim();
  return terminal && appKey && secret ? { terminal, appKey, secret } : undefined;
}

async function callApi(config: TranzilaConfig, path: string, body: object): Promise<unknown> {
  const time = String(Math.floor(Date.now() / 1000));
  const nonce = randomBytes(40).toString("hex");
  const response = await fetch(API + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-tranzila-api-app-key": config.appKey,
      "X-tranzila-api-request-time": time,
      "X-tranzila-api-nonce": nonce,
      "X-tranzila-api-access-token": createHmac("sha256", config.secret + time + nonce)
        .update(config.appKey)
        .digest("hex"),
    },
    body: JSON.stringify({ terminal_name: config.terminal, ...body }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Tranzila answered ${path} with status ${response.status}.`);
  return response.json();
}

/**
 * Asks Tranzila to accept only this amount, for the next 20 minutes. It needs the terminal's token
 * module, so a terminal without it gets undefined and pays without the lock. That is safe, because
 * an Order becomes Paid only if the amount that was really charged is its total.
 */
async function lockAmount(config: TranzilaConfig, amount: number): Promise<string | undefined> {
  try {
    const answer = (await callApi(config, "/v2/handshake/create", { sum: amount / 100 })) as {
      thtk?: unknown;
      error_code?: unknown;
      message?: unknown;
    } | null;
    if (typeof answer?.thtk === "string" && answer.thtk) return answer.thtk;
    console.warn(`Tranzila didn't lock the amount: ${answer?.error_code} ${answer?.message}`);
  } catch (error) {
    console.warn("Tranzila didn't lock the amount:", error);
  }
  return undefined;
}

export type PaymentPageRequest = {
  /** Comes back in the notification, and says which payment it is about. */
  paymentId: string;
  /** In agorot. */
  amount: number;
  customer: { name: string; email: string; phone: string };
  /** The Store's public address, with no trailing slash. */
  storeUrl: string;
};

/** The address of the hosted payment page, and the form fields to open it with. */
export async function openPaymentPage(
  config: TranzilaConfig,
  { paymentId, amount, customer, storeUrl }: PaymentPageRequest,
): Promise<{ action: string; fields: Record<string, string> }> {
  const token = await lockAmount(config, amount);
  const returnUrl = `${storeUrl}/api/payments/tranzila/return`;
  return {
    action: `https://directng.tranzila.com/${encodeURIComponent(config.terminal)}/iframenew.php`,
    fields: {
      sum: priceToInput(amount),
      currency: "1", // ILS
      cred_type: "1", // A single charge
      tranmode: "A",
      lang: "il",
      pdesc: paymentId.replaceAll("-", ""),
      contact: customer.name,
      email: customer.email,
      phone: customer.phone,
      success_url_address: `${returnUrl}?result=success`,
      fail_url_address: `${returnUrl}?result=failure`,
      notify_url_address: `${storeUrl}/api/payments/tranzila/notify`,
      ...(token && { thtk: token, new_process: "1" }),
    },
  };
}

export type Notification = {
  paymentId: string;
  /** Tranzila's index of the transaction, which is how its API finds it. */
  index: string;
  cardLast4: string | null;
};

/**
 * Reads what a notification says about a successful charge. Undefined if it's about a declined one,
 * or isn't about one of our payments. Anyone can send one, so nothing in it can be trusted.
 */
export function readNotification(fields: URLSearchParams): Notification | undefined {
  const id = /^([\da-f]{8})([\da-f]{4})([\da-f]{4})([\da-f]{4})([\da-f]{12})$/i.exec(
    fields.get("pdesc") ?? "",
  );
  const index = fields.get("index") ?? "";
  if (fields.get("Response") !== "000" || !id || !/^[1-9]\d{0,14}$/.test(index)) return undefined;
  return {
    paymentId: id.slice(1).join("-").toLowerCase(),
    index,
    cardLast4: /\d{4}$/.exec(fields.get("ccno") ?? "")?.[0] ?? null,
  };
}

export type Charge = {
  /** In agorot. */
  amount: number;
  authorizationNumber: string | null;
  installments: number;
  /** What to keep for support: no card token, expiry date or ID number. */
  details: Record<string, string>;
};

const KEPT_FIELDS = [
  "index",
  "transaction_date",
  "transaction_time",
  "amount",
  "currency",
  "processor_response_code",
  "authorization_number",
  "number_of_payments",
  "txn_type",
  "txn_payment_method",
  "transtatus",
  "card_brand",
];

/**
 * Asks Tranzila itself about a transaction, and returns it only if it's a successful charge in ILS
 * that was made for this payment. Throws, saying why, about anything else or anything unclear.
 *
 * The docs list the fields of a transaction only for the sibling report API. They don't say where, or
 * whether, our pdesc comes back, so it's checked in the user_defined fields, and the names of the
 * fields that hold it are kept with the payment.
 */
export async function verifyCharge(
  config: TranzilaConfig,
  { index, paymentId }: Pick<Notification, "index" | "paymentId">,
  notBefore: Date,
): Promise<Charge> {
  const answer = (await callApi(config, "/v1/transactions", {
    transaction_index: Number(index),
  })) as { transactions?: unknown } | null;
  const list = Array.isArray(answer?.transactions) ? answer.transactions : [];
  const found = list.find((item) => String(item?.index) === index) as
    | Record<string, unknown>
    | undefined;
  if (!found) throw new Error("Tranzila doesn't list the transaction.");

  const field = (name: string) => {
    const value = found[name];
    return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  };
  const refuse = (name: string): never => {
    throw new Error(`The transaction's ${name} isn't as expected: ${JSON.stringify(field(name))}`);
  };
  if (field("processor_response_code") !== "000") refuse("processor_response_code");
  if (!["1", "376", "ILS", "NIS"].includes(field("currency").toUpperCase())) refuse("currency");
  if (/credit|refund|cancel|void/i.test(field("txn_type"))) refuse("txn_type");
  // In agorot, unlike the hosted page's sum: a charge of 15 shekels came back as "1500". Anything but
  // whole agorot is refused, because the wrong unit is off by a factor of 100.
  if (!/^[1-9]\d{0,8}$/.test(field("amount"))) refuse("amount");
  const amount = Number(field("amount"));

  // An old transaction must not pay for a new Order. Days, because the time zone isn't documented.
  const date = /^\d{4}-\d{2}-\d{2}/.exec(field("transaction_date"))?.[0];
  const dayBefore = new Date(notBefore.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (!date || date < dayBefore) refuse("transaction_date");

  const ours = paymentId.replaceAll("-", "");
  for (const [name, value] of Object.entries(found)) {
    if (!/^user_defined_\d+$/.test(name) || typeof value !== "string") continue;
    if (/^[\da-f]{32}$/i.test(value) && value.toLowerCase() !== ours) refuse(name);
  }

  const idFields = Object.keys(found).filter((name) => field(name).toLowerCase().includes(ours));

  const installments = Number(field("number_of_payments"));
  return {
    amount,
    authorizationNumber: field("authorization_number") || null,
    installments: Number.isInteger(installments) && installments > 1 ? installments : 1,
    details: {
      ...Object.fromEntries(KEPT_FIELDS.map((name) => [name, field(name)])),
      payment_id_fields: idFields.join(", "),
    },
  };
}
