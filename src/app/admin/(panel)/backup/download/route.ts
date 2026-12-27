import { Readable } from "node:stream";
import { requireMerchant } from "@/auth/session";
import { exportBackup } from "@/backup/export";

// The longest that Vercel's free plan allows. It counts until the download ends.
export const maxDuration = 300;

// en-CA writes a date as 2026-12-27. The server's own time zone is usually UTC.
const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone: "Asia/Jerusalem" });

export async function GET() {
  await requireMerchant();
  // Streamed, because Vercel limits the size of any other response. Not named .gz, because Safari
  // unpacks such a file when it's downloaded.
  return new Response(Readable.toWeb(exportBackup()) as ReadableStream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="store-backup-${date.format(new Date())}.kolbo"`,
      "Cache-Control": "no-store",
    },
  });
}
