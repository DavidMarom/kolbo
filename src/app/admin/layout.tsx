import "@fontsource-variable/assistant";
import styles from "./admin.module.css";

/** Sets the font of every Admin page, the sign-in page included. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className={styles.admin}>{children}</div>;
}
