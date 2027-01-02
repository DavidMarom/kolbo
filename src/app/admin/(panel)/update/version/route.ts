import { requireMerchant } from "@/auth/session";
import { VERSION } from "@/updates/version";

/** Lets a page that waits for an update see when the new version is live. */
export async function GET() {
  await requireMerchant();
  return Response.json({ version: VERSION }, { headers: { "Cache-Control": "no-store" } });
}
