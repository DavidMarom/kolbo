import { headers } from "next/headers";
import { isHttps } from "./https";

/** The Store's public address, for links that another service follows. No trailing slash. */
export async function getStoreUrl(): Promise<string> {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  // On Vercel APP_URL isn't needed: the request carries the Store's own domain.
  return `${isHttps() ? "https" : "http"}://${(await headers()).get("host")}`;
}
