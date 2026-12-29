import { beforeEach, expect, test, vi } from "vitest";
import { setUpMerchant } from "@/auth/setup";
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

test("the setup screen makes the first Merchant, who then signs in with the password", async () => {
  expect(await getSignInMode()).toBe("setup");
  expect(await signIn(email, password)).toBeUndefined();
  const session = await setUpMerchant({ email: " Dana@Example.com", password });
  expect(await findSessionMerchant(session!.token)).toMatchObject({ email });

  expect(await getSignInMode()).toBe("database");
  expect(await signIn("DANA@example.com ", password)).toBeDefined();
  expect(await signIn(email, "wrong-horse-battery")).toBeUndefined();
  expect(await signIn("stranger@example.com", password)).toBeUndefined();
  const [saved] = await getDb().select().from(merchantPasswords);
  expect(saved!.passwordHash).not.toContain(password);
});

test("the setup works once, even for two people at the same time", async () => {
  const results = await Promise.all([
    setUpMerchant({ email, password }),
    setUpMerchant({ email: "noa@example.com", password }),
  ]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await getDb().$count(merchantPasswords)).toBe(1);
  expect(await setUpMerchant({ email, password })).toBeUndefined();
});

test("ADMIN_EMAIL and ADMIN_PASSWORD come before the password in the database", async () => {
  vi.stubEnv("ADMIN_EMAIL", email);
  expect(await getSignInMode()).toBe("misconfigured");
  expect(await setUpMerchant({ email, password })).toBeUndefined();
  vi.stubEnv("ADMIN_EMAIL", "");
  await setUpMerchant({ email, password });

  vi.stubEnv("ADMIN_EMAIL", email);
  vi.stubEnv("ADMIN_PASSWORD", "a-new-password-in-env");
  expect(await getSignInMode()).toBe("env");
  expect(await signIn(email, password)).toBeUndefined();
  expect(await signIn(email, "a-new-password-in-env")).toBeDefined();
  expect(await getDb().$count(merchants)).toBe(1);
});

test("each wrong field is explained", () => {
  const right = { email, password, passwordAgain: password };
  expect(checkSetupForm(right)).toEqual({});
  const wrong = { email: "dana", password: "short", passwordAgain: "" };
  expect(Object.keys(checkSetupForm(wrong))).toEqual(["email", "password"]);
  expect(Object.keys(checkSetupForm({ ...right, passwordAgain: "other" }))).toEqual([
    "passwordAgain",
  ]);
});
