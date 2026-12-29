import { beforeEach, expect, test, vi } from "vitest";
import { logSetupCode, setUpMerchant } from "@/auth/setup";
import { checkSetupForm } from "@/auth/setup-input";
import { findSessionMerchant, getSignInMode, signIn } from "@/auth/sign-in";
import { getDb } from "@/db";
import { merchantPasswords, merchants } from "@/db/schema";
import { resetDb } from "./db";

const email = "dana@example.com";
const password = "correct-horse-battery";

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAIL", "");
  vi.stubEnv("ADMIN_PASSWORD", "");
  await resetDb();
});

/** Opens the setup screen, and returns the code that it wrote to the log. */
async function readCode() {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await logSetupCode();
  const line = String(log.mock.calls[0]?.[0]);
  log.mockRestore();
  expect(line).toMatch(/^Kolbo setup code: ([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
  return line.split(": ")[1]!;
}

test("the code from the log makes the first Merchant, who then signs in with the password", async () => {
  expect(await getSignInMode()).toBe("setup");
  expect(await signIn(email, password)).toBeUndefined();
  const code = await readCode();
  const session = await setUpMerchant({ email: " Dana@Example.com", password, code });
  expect(await findSessionMerchant(session!.token)).toMatchObject({ email });

  expect(await getSignInMode()).toBe("database");
  expect(await signIn("DANA@example.com ", password)).toBeDefined();
  expect(await signIn(email, "wrong-horse-battery")).toBeUndefined();
  expect(await signIn("stranger@example.com", password)).toBeUndefined();
  const [saved] = await getDb().select().from(merchantPasswords);
  expect(saved!.passwordHash).not.toContain(password);
});

test("the code stays the same until it's used, and can be typed carelessly", async () => {
  const code = await readCode();
  expect(await readCode()).toBe(code);
  const typed = ` ${code.toLowerCase().replaceAll("-", " ")}`;
  expect(await setUpMerchant({ email, password, code: typed })).toBeDefined();
});

test.each(["", "ABCD-EFGH-JKLM-NPQR"])("the wrong code %j changes nothing", async (code) => {
  expect(await setUpMerchant({ email, password, code })).toBeUndefined();
  await readCode();
  expect(await setUpMerchant({ email, password, code })).toBeUndefined();
  expect(await getDb().$count(merchants)).toBe(0);
  expect(await getSignInMode()).toBe("setup");
});

test("the setup works once, even for two people at the same time", async () => {
  const code = await readCode();
  const results = await Promise.all([
    setUpMerchant({ email, password, code }),
    setUpMerchant({ email: "noa@example.com", password, code }),
  ]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await getDb().$count(merchantPasswords)).toBe(1);
  const later = await readCode();
  expect(await setUpMerchant({ email, password, code: later })).toBeUndefined();
});

test("ADMIN_EMAIL and ADMIN_PASSWORD come before the password in the database", async () => {
  const code = await readCode();
  vi.stubEnv("ADMIN_EMAIL", email);
  expect(await getSignInMode()).toBe("misconfigured");
  expect(await setUpMerchant({ email, password, code })).toBeUndefined();
  vi.stubEnv("ADMIN_EMAIL", "");
  await setUpMerchant({ email, password, code });

  vi.stubEnv("ADMIN_EMAIL", email);
  vi.stubEnv("ADMIN_PASSWORD", "a-new-password-in-env");
  expect(await getSignInMode()).toBe("env");
  expect(await signIn(email, password)).toBeUndefined();
  expect(await signIn(email, "a-new-password-in-env")).toBeDefined();
  expect(await getDb().$count(merchants)).toBe(1);
});

test("each wrong field is explained", () => {
  const right = { code: "ABCD", email, password, passwordAgain: password };
  expect(checkSetupForm(right)).toEqual({});
  const wrong = { code: "", email: "dana", password: "short", passwordAgain: "" };
  expect(Object.keys(checkSetupForm(wrong))).toEqual(["code", "email", "password"]);
  expect(Object.keys(checkSetupForm({ ...right, passwordAgain: "other" }))).toEqual([
    "passwordAgain",
  ]);
});
