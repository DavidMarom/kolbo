import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>כלבו</h1>
      <p>
        <Link href="/products">לכל המוצרים</Link>
      </p>
      <p>החנות מותקנת ופועלת. כאן יופיע דף הבית שלה.</p>
    </main>
  );
}
