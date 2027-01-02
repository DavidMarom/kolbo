import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { homeSections } from "@/store/home-sections";
import { findStoreSettings } from "@/store/settings";
import styles from "../../admin.module.css";
import { saveHome } from "./actions";
import { HomeForm } from "./home-form";

export const metadata: Metadata = { title: "עמוד הבית" };

export default async function AdminHomePage({ searchParams }: PageProps<"/admin/home">) {
  await requireMerchant();
  const [{ saved }, settings] = await Promise.all([searchParams, findStoreSettings()]);
  const sections = homeSections(settings.homeSections, settings.theme);

  return (
    <>
      <div className={styles.titleRow}>
        <h1>עמוד הבית</h1>
        <Link href="/" prefetch={false} className={styles.secondary}>
          לצפייה בעמוד
        </Link>
      </div>
      {saved && (
        <p role="status" className={styles.notice}>
          עמוד הבית נשמר ומופיע כך בחנות.
        </p>
      )}
      {/* The key starts the form over after a save, so that it shows what was saved. */}
      <HomeForm
        key={JSON.stringify([settings.theme, sections])}
        action={saveHome}
        initialSections={sections}
        theme={settings.theme}
      />
    </>
  );
}
