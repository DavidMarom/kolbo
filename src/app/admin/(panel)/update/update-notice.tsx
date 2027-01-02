import Link from "next/link";
import { findStoreHost } from "@/updates/host";
import { listNewReleases } from "@/updates/releases";
import { VERSION } from "@/updates/version";
import styles from "../../admin.module.css";

/** Says on the first screen that there is a new version. Without an answer from GitHub, nothing. */
export async function UpdateNotice() {
  if (findStoreHost().kind === "automatic") return null;
  const [latest] = await listNewReleases(VERSION, true).catch(() => []);
  if (!latest) return null;
  return (
    <p className={styles.notice}>
      יצאה גרסה חדשה של כלבו, <bdi>{latest.version}</bdi>.{" "}
      <Link href="/admin/update">מה חדש ואיך מעדכנים</Link>
    </p>
  );
}
