import { createHash, randomBytes } from "node:crypto";

/** A secret for a sign-in link or a session cookie. Only its hash is stored. */
export function createToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
