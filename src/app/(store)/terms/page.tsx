import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStore } from "@/store/settings";
import styles from "./terms.module.css";

export const metadata: Metadata = { title: "תנאי שימוש" };

export default async function TermsPage() {
  const { terms } = await getStore();
  if (!terms) notFound();
  return (
    <main>
      <h1>תנאי שימוש</h1>
      <p className={styles.text}>{terms}</p>
    </main>
  );
}
