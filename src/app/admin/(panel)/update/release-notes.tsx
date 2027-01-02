import type { Release } from "@/updates/releases";
import styles from "../../admin.module.css";

/** What is new in each Release. Its notes are a list in Markdown, and shown as plain text. */
export function ReleaseNotes({ releases }: { releases: Release[] }) {
  return releases.map(({ version, notes }) => {
    const lines = notes.split(/\r?\n/).map((line) => line.trim());
    const items = lines.filter((line) => line.startsWith("- ")).map((line) => line.slice(2));
    return (
      <section key={version} className={styles.panel}>
        <h2>מה חדש בגרסה {version}</h2>
        {items.length > 0 ? (
          <ul>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p>{lines.filter(Boolean).join(" ") || "אין פירוט."}</p>
        )}
      </section>
    );
  });
}
