import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { imageUrl } from "@/catalog/images";
import { listProducts } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import { DEFAULT_STORE_NAME, findStoreSettings } from "@/store/settings";
import { colorValues } from "@/store/settings-input";
import styles from "../../admin.module.css";
import { saveSettings } from "./actions";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "הגדרות החנות" };

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  await requireMerchant();
  const [{ saved }, settings, products] = await Promise.all([
    searchParams,
    findStoreSettings(),
    listProducts(),
  ]);
  const {
    name,
    logoImageId,
    theme,
    themeColors,
    productColumns,
    productImageShape,
    productCorners,
    featuredProductId,
    supportPhone,
    supportEmail,
    terms,
    popupEnabled,
    popupTitle,
    popupText,
    announcementEnabled,
    announcementText,
    announcementLink,
    announcementColor,
  } = settings;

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
          ...colorValues(themeColors),
          productColumns: productColumns ? String(productColumns) : "",
          productImageShape: productImageShape ?? "",
          productCorners: productCorners ?? "",
          featuredProductId: featuredProductId ?? "",
          supportPhone: supportPhone ?? "",
          supportEmail: supportEmail ?? "",
          terms: terms ?? "",
          popupEnabled: popupEnabled ? "on" : "",
          popupTitle: popupTitle ?? "",
          popupText: popupText ?? "",
          announcementEnabled: announcementEnabled ? "on" : "",
          announcementText: announcementText ?? "",
          announcementLink: announcementLink ?? "",
          announcementColor,
        }}
        savedLogoUrl={logoImageId ? imageUrl(logoImageId) : undefined}
        defaultName={DEFAULT_STORE_NAME}
        products={products.map(({ id, name, variants }) => {
          const { imageId, variant } = summarizeVariants(variants);
          const problem = !imageId ? "אין תמונה" : variant?.outOfStock && "אזל מהמלאי";
          return { id, label: problem ? `${name} (${problem})` : name };
        })}
      />
    </>
  );
}
