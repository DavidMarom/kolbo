import Link from "next/link";
import { textOn } from "@/store/themes";
import styles from "./announcement-bar.module.css";

type Props = { text: string; link: string | null; color: string };

/** The Announcement Bar, above the header of every page. With a link, all of its text is the link. */
export function AnnouncementBar({ text, link, color }: Props) {
  return (
    <aside
      aria-label="הודעה מהחנות"
      className={styles.bar}
      style={{ color: textOn(color), background: color }}
    >
      {link ? <Link href={link}>{text}</Link> : <p>{text}</p>}
    </aside>
  );
}
