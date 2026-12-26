import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { imageUrl } from "@/catalog/images";
import { DEFAULT_STORE_NAME, findStoreSettings } from "@/store/settings";
import styles from "../../admin.module.css";
import { saveSettings } from "./actions";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "הגדרות החנות" };

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  await requireMerchant();
  const [{ saved }, settings] = await Promise.all([
    searchParams,
    findStoreSettings(),
  ]);
  const { name, logoImageId, theme, supportPhone, supportEmail, terms } = settings;

  return (
    <>
      <div className={styles.titleRow}>
        <h1>הגדרות החנות</h1>
      </div>
      {saved && (
        <p role="status" className={styles.notice}>
          ההגדרות נשמרו ומופיעות בחנות.
        </p>
      )}
      {/* The key starts the form over after a save, so that it shows what was saved. */}
      <SettingsForm
        key={JSON.stringify(settings)}
        action={saveSettings}
        initialValues={{
          name: name ?? "",
          theme,
          supportPhone: supportPhone ?? "",
          supportEmail: supportEmail ?? "",
          terms: terms ?? "",
        }}
        savedLogoUrl={logoImageId ? imageUrl(logoImageId) : undefined}
        defaultName={DEFAULT_STORE_NAME}
      />
    </>
  );
}
