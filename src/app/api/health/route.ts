import { sql } from "drizzle-orm";
import { getDb } from "@/db";

// Checked at request time. Prerendering would freeze the answer at build time.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ status: "ok" });
  } catch (error) {
    console.error("Health check failed:", error);
    return Response.json({ status: "error" }, { status: 503 });
  }
}
