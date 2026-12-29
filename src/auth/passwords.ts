import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { promisify } from "node:util";

/**
 * The password is the only thing that keeps strangers out, and nothing limits how many guesses they
 * make. A shorter one is refused, so that guessing stays hopeless.
 */
export const MIN_PASSWORD_LENGTH = 12;

const derive = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

// One of the settings that OWASP recommends for scrypt. It takes 16 MB of memory.
const COST = { N: 2 ** 14, r: 8, p: 5 };
const KEY_LENGTH = 32;

/** Returns `scrypt:N:r:p:salt:key`. The settings are in it, so that they can change later. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, KEY_LENGTH, COST);
  const { N, r, p } = COST;
  return ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join(":");
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [, N, r, p, salt, key] = hash.split(":");
  const expected = Buffer.from(key!, "base64url");
  const actual = await derive(password, Buffer.from(salt!, "base64url"), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(actual, expected);
}
