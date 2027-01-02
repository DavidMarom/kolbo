import { beforeEach, expect, test, vi } from "vitest";
import { addMerchant, changePassword, deleteMerchant, listMerchants } from "@/auth/merchants";
import { setUpMerchant } from "@/auth/setup";
import { findSessionMerchant, getSignInMode, signIn } from "@/auth/sign-in";
import { getDb } from "@/db";
import { merchantPasswords, merchants } from "@/db/schema";
import { resetDb } from "./db";

const dana = { email: "dana@example.com", password: "correct-horse-battery" };
const noa = { email: "noa@example.com", password: "a-password-for-noa" };
const NEW_PASSWORD = "a-brand-new-password";

const setEnv = (email: string, password: string) => {
  vi.stubEnv("ADMIN_EMAIL", email);
  vi.stubEnv("ADMIN_PASSWORD", password);
};
const enter = async ({ email, password }: typeof dana) => {
  const session = await signIn(email, password);
  return { token: session!.token, merchant: (await findSessionMerchant(session!.token))! };
};
const change = async (who: Awaited<ReturnType<typeof enter>>, current: string, password: string) =>
  changePassword(who.merchant, { current, password, sessionToken: who.token });

beforeEach(async () => {
  setEnv("", "");
  await resetDb();
});

test.each(["database", "env"] as const)("an added Merchant signs in (%s)", async (mode) => {
  if (mode === "env") setEnv(dana.email, dana.password);
  else await setUpMerchant(dana);
  await enter(dana);
  const added = await addMerchant({ ...noa, email: " Noa@Example.com" });
  expect(added).toMatchObject({ email: noa.email });
  expect((await enter(noa)).merchant.id).toBe(added!.id);
  expect(await signIn(noa.email, dana.password)).toBeUndefined();
  expect(await signIn(dana.email, noa.password)).toBeUndefined();
  expect((await listMerchants()).map(({ email }) => email)).toEqual([dana.email, noa.email]);
});

test("an address that signs in can't be added again, and keeps its password", async () => {
  setEnv(dana.email, dana.password);
  const again = { ...noa, password: NEW_PASSWORD };
  const results = await Promise.all([addMerchant(noa), addMerchant(noa)]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await addMerchant(again)).toBeUndefined();
  expect(await signIn(noa.email, NEW_PASSWORD)).toBeUndefined();
  expect(await addMerchant({ ...dana, password: NEW_PASSWORD })).toBeUndefined();
  expect(await signIn(dana.email, NEW_PASSWORD)).toBeUndefined();
});

test("a Merchant from a Backup has no password, until someone adds the address again", async () => {
  await setUpMerchant(dana);
  await getDb().insert(merchants).values({ email: noa.email });
  expect((await listMerchants())[1]).toMatchObject({ email: noa.email, canSignIn: false });
  expect(await signIn(noa.email, "")).toBeUndefined();
  expect(await addMerchant(noa)).toBeDefined();
  expect(await signIn(noa.email, noa.password)).toBeDefined();
});

test("a deleted Merchant is out at once, and can be added with a new password", async () => {
  await setUpMerchant(dana);
  const me = await enter(dana);
  await addMerchant(noa);
  const other = await enter(noa);
  expect(await deleteMerchant(other.merchant.id, me.merchant.id)).toBe(true);
  expect(await findSessionMerchant(other.token)).toBeUndefined();
  expect(await signIn(noa.email, noa.password)).toBeUndefined();
  // Someone who was just deleted deletes nobody.
  expect(await deleteMerchant(me.merchant.id, other.merchant.id)).toBe(false);
  await addMerchant({ ...noa, password: NEW_PASSWORD });
  expect(await signIn(noa.email, NEW_PASSWORD)).toBeDefined();
});

test("nobody deletes themselves, and two who delete each other leave one", async () => {
  await setUpMerchant(dana);
  await addMerchant(noa);
  const [first, second] = [(await enter(dana)).merchant.id, (await enter(noa)).merchant.id];
  expect(await deleteMerchant(first, first)).toBe(false);
  const results = await Promise.all([deleteMerchant(first, second), deleteMerchant(second, first)]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await getDb().$count(merchants)).toBe(1);
  expect(await getSignInMode()).toBe("database");
});

test("ADMIN_EMAIL can't be deleted, and neither can the last password", async () => {
  await addMerchant(noa);
  setEnv(dana.email, dana.password);
  const [me, other] = [await enter(dana), await enter(noa)];
  expect(await deleteMerchant(me.merchant.id, other.merchant.id)).toBe(false);
  // Dana is still signed in, but has no password of her own once the env variables are gone.
  setEnv("", "");
  expect(await deleteMerchant(other.merchant.id, me.merchant.id)).toBe(false);
  expect(await getSignInMode()).toBe("database");
});

test("changing the password needs the current one, and ends the other sessions", async () => {
  await setUpMerchant(dana);
  await addMerchant(noa);
  const [me, elsewhere, other] = [await enter(dana), await enter(dana), await enter(noa)];
  expect(await change(me, "wrong-horse-battery", NEW_PASSWORD)).toBe(false);
  expect(await signIn(dana.email, dana.password)).toBeDefined();

  expect(await change(me, dana.password, NEW_PASSWORD)).toBe(true);
  expect(await signIn(dana.email, dana.password)).toBeUndefined();
  expect(await signIn(dana.email, NEW_PASSWORD)).toBeDefined();
  expect(await findSessionMerchant(me.token)).toBeDefined();
  expect(await findSessionMerchant(elsewhere.token)).toBeUndefined();
  expect(await findSessionMerchant(other.token)).toBeDefined();
});

test("a changed password replaces ADMIN_PASSWORD, until a new one is set", async () => {
  setEnv(dana.email, dana.password);
  expect(await change(await enter(dana), dana.password, NEW_PASSWORD)).toBe(true);
  expect(await signIn(dana.email, dana.password)).toBeUndefined();
  expect(await signIn(dana.email, NEW_PASSWORD)).toBeDefined();
  // A second change still keeps ADMIN_PASSWORD out.
  expect(await change(await enter({ ...dana, password: NEW_PASSWORD }), NEW_PASSWORD, "one-more-password")).toBe(true);
  expect(await signIn(dana.email, dana.password)).toBeUndefined();
  const [saved] = await getDb().select().from(merchantPasswords);
  expect(JSON.stringify(saved)).not.toContain(dana.password);

  setEnv(dana.email, "a-way-back-in-env");
  expect(await signIn(dana.email, "one-more-password")).toBeUndefined();
  expect(await change(await enter({ ...dana, password: "a-way-back-in-env" }), "a-way-back-in-env", NEW_PASSWORD)).toBe(true);
  expect(await signIn(dana.email, "a-way-back-in-env")).toBeUndefined();

  setEnv("", "");
  expect(await signIn(dana.email, NEW_PASSWORD)).toBeDefined();
});

test("the same password as ADMIN_PASSWORD can be chosen", async () => {
  setEnv(dana.email, dana.password);
  expect(await change(await enter(dana), dana.password, dana.password)).toBe(true);
  expect(await signIn(dana.email, dana.password)).toBeDefined();
});
