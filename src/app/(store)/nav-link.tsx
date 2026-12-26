"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A link that marks itself when its page is the open one. */
export function NavLink(props: { href: string; className?: string; children: string }) {
  // The browser's address has the Hebrew slug encoded.
  const current = usePathname() === encodeURI(props.href);
  return <Link {...props} aria-current={current ? "page" : undefined} />;
}
