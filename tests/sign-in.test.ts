import { beforeEach, expect, test, vi } from "vitest";
import { endSession, findSessionMerchant, signIn } from "@/auth/sign-in";
import { getDb } from "@/db";
import { merchants, sessions } from "@/db/schema";
import { resetDb } from "./db";

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAIL", "Dana@Example.com");
  await resetDb();
});

test("ADMIN_EMAIL signs in, until the Merchant signs out", async () => {
  const session = await signIn(" DANA@example.com ");
  expect(await findSessionMerchant(session!.token)).toMatchObject({ email: "dana@example.com" });
  await endSession(session!.token);
  expect(await findSessionMerchant(session!.token)).toBeUndefined();
});

test("signing in again, even at the same time, keeps one Merchant", async () => {
  const results = await Promise.all([signIn("dana@example.com"), signIn("dana@example.com")]);
  expect(results).not.toContain(undefined);
  expect(await getDb().$count(merchants)).toBe(1);
  expect(await getDb().$count(sessions)).toBe(2);
});

test("expired sessions are refused", async () => {
  const session = await signIn("dana@example.com");
  await getDb().update(sessions).set({ expiresAt: new Date() });
  expect(await findSessionMerchant(session!.token)).toBeUndefined();
});

test("any other address is refused", async () => {
  expect(await signIn("stranger@example.com")).toBeUndefined();
  expect(await signIn("")).toBeUndefined();
  expect(await getDb().$count(merchants)).toBe(0);
});

test("after ADMIN_EMAIL changes, the old address is refused", async () => {
  await signIn("dana@example.com");
  vi.stubEnv("ADMIN_EMAIL", "noa@example.com");
  expect(await signIn("dana@example.com")).toBeUndefined();
  expect(await signIn("noa@example.com")).toBeDefined();
});

test("nobody signs in while ADMIN_EMAIL is empty", async () => {
  vi.stubEnv("ADMIN_EMAIL", " ");
  expect(await signIn("")).toBeUndefined();
  expect(await signIn(" ")).toBeUndefined();
});
