"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "../admin.module.css";

/** A link of the Admin Panel's menu. It stays marked on the pages under its own, such as one Order. */
export function NavLink({ href, children }: { href: string; children: string }) {
  const path = usePathname();
  const current =
    path === href ? "page" : href !== "/admin" && path.startsWith(`${href}/`) ? "true" : undefined;
  return (
    <Link href={href} className={styles.navLink} aria-current={current}>
      {children}
    </Link>
  );
}
