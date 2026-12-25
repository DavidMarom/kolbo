import { beforeEach, expect, test, vi } from "vitest";
import {
  endSession,
  findSessionMerchant,
  requestSignInLink,
  signInWithToken,
  welcomeFirstMerchant,
} from "@/auth/sign-in";
import { getDb } from "@/db";
import { merchants, sessions, signInTokens } from "@/db/schema";
import { sendEmail } from "@/email/send";
import { resetDb } from "./db";

vi.mock("@/email/send", () => ({ sendEmail: vi.fn() }));
const send = vi.mocked(sendEmail);

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAIL", "Dana@Example.com");
  vi.stubEnv("APP_URL", "https://store.example");
  send.mockReset();
  await resetDb();
});

function lastToken() {
  const url = /https:\S+/.exec(send.mock.lastCall![0].text)![0];
  expect(url).toMatch(/^https:\/\/store\.example\/admin\/sign-in\/confirm\?token=/);
  return new URL(url).searchParams.get("token")!;
}

const allowResend = () => getDb().update(signInTokens).set({ createdAt: new Date(0) });

test("only the first boot emails ADMIN_EMAIL a link", async () => {
  await welcomeFirstMerchant();
  await welcomeFirstMerchant();
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.lastCall![0].to).toBe("dana@example.com");
});

test("a link signs in once, until the Merchant signs out", async () => {
  await requestSignInLink(" DANA@example.com ");
  const token = lastToken();
  const results = await Promise.all([signInWithToken(token), signInWithToken(token)]);
  const [session] = results.filter((result) => result !== undefined);
  expect(results).toContain(undefined);

  expect(await findSessionMerchant(session!.token)).toMatchObject({ email: "dana@example.com" });
  await endSession(session!.token);
  expect(await findSessionMerchant(session!.token)).toBeUndefined();
});

test("expired links and sessions are refused", async () => {
  await requestSignInLink("dana@example.com");
  await getDb().update(signInTokens).set({ expiresAt: new Date() });
  expect(await signInWithToken(lastToken())).toBeUndefined();

  await allowResend();
  await requestSignInLink("dana@example.com");
  const session = await signInWithToken(lastToken());
  await getDb().update(sessions).set({ expiresAt: new Date() });
  expect(await findSessionMerchant(session!.token)).toBeUndefined();
});

test("an address that isn't a Merchant's gets nothing", async () => {
  await requestSignInLink("stranger@example.com");
  expect(send).not.toHaveBeenCalled();
  expect(await getDb().$count(merchants)).toBe(1);
});

test("links are sent at most once a minute, but a failed email can be retried", async () => {
  send.mockRejectedValueOnce(new Error("SMTP is down"));
  await expect(requestSignInLink("dana@example.com")).rejects.toThrow("SMTP is down");
  await requestSignInLink("dana@example.com");
  await requestSignInLink("dana@example.com");
  expect(send).toHaveBeenCalledTimes(2);

  await allowResend();
  await requestSignInLink("dana@example.com");
  expect(send).toHaveBeenCalledTimes(3);
});
