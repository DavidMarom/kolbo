import { beforeEach, expect, test, vi } from "vitest";
import { endSession, findSessionMerchant, getSignInMode, signIn } from "@/auth/sign-in";
import { getDb } from "@/db";
import { merchants, sessions } from "@/db/schema";
import { resetDb } from "./db";

const PASSWORD = "correct-horse-battery";

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAIL", "Dana@Example.com");
  vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
  await resetDb();
});

test("ADMIN_EMAIL signs in, until the Merchant signs out", async () => {
  const session = await signIn(" DANA@example.com ", PASSWORD);
  expect(await findSessionMerchant(session!.token)).toMatchObject({ email: "dana@example.com" });
  await endSession(session!.token);
  expect(await findSessionMerchant(session!.token)).toBeUndefined();
});

test("signing in again, even at the same time, keeps one Merchant", async () => {
  const results = await Promise.all([signIn("dana@example.com", PASSWORD), signIn("dana@example.com", PASSWORD)]);
  expect(results).not.toContain(undefined);
  expect(await getDb().$count(merchants)).toBe(1);
  expect(await getDb().$count(sessions)).toBe(2);
});

test("expired sessions are refused", async () => {
  const session = await signIn("dana@example.com", PASSWORD);
  await getDb().update(sessions).set({ expiresAt: new Date() });
  expect(await findSessionMerchant(session!.token)).toBeUndefined();
});

test("any other address is refused", async () => {
  expect(await signIn("stranger@example.com", PASSWORD)).toBeUndefined();
  expect(await signIn("", PASSWORD)).toBeUndefined();
  expect(await getDb().$count(merchants)).toBe(0);
});

test("after ADMIN_EMAIL changes, the old address is refused", async () => {
  await signIn("dana@example.com", PASSWORD);
  vi.stubEnv("ADMIN_EMAIL", "noa@example.com");
  expect(await signIn("dana@example.com", PASSWORD)).toBeUndefined();
  expect(await signIn("noa@example.com", PASSWORD)).toBeDefined();
});

test("nobody signs in while ADMIN_EMAIL is empty", async () => {
  vi.stubEnv("ADMIN_EMAIL", " ");
  expect(await signIn("", PASSWORD)).toBeUndefined();
  expect(await signIn(" ", PASSWORD)).toBeUndefined();
});

test("a wrong password is refused", async () => {
  expect(await signIn("dana@example.com", "wrong-horse-battery")).toBeUndefined();
  expect(await signIn("dana@example.com", "")).toBeUndefined();
  expect(await getDb().$count(sessions)).toBe(0);
});

test.each(["", "short"])("nobody signs in while ADMIN_PASSWORD is %j", async (password) => {
  expect(await getSignInMode()).toBe("env");
  vi.stubEnv("ADMIN_PASSWORD", password);
  expect(await getSignInMode()).toBe("misconfigured");
  expect(await signIn("dana@example.com", password)).toBeUndefined();
});
