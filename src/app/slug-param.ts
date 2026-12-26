import { notFound } from "next/navigation";

/** Next.js passes a Hebrew slug percent-encoded, as it is in the address. */
export function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    notFound();
  }
}
