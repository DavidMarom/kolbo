import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findOrder } from "@/orders/orders";
import styles from "../../../../admin.module.css";
import { markFulfilled } from "../../actions";

export const metadata: Metadata = { title: "סימון הזמנה כנמסרה או נשלחה" };

export default async function FulfillOrderPage({
  params,
}: PageProps<"/admin/orders/[id]/fulfill">) {
  await requireMerchant();
  const order = await findOrder((await params).id);
  if (!order) notFound();
  if (order.status !== "paid") redirect(`/admin/orders/${order.id}`);

  return (
    <>
      <h1>
        הזמנה <bdi dir="ltr">#{order.orderNumber}</bdi> נמסרה או נשלחה?
      </h1>
      <p>אחרי הסימון אי אפשר להחזיר את ההזמנה למצב הקודם.</p>
      <form action={markFulfilled.bind(null, order.id)} className={styles.actions}>
        <button className={styles.primary}>כן, נמסרה או נשלחה</button>
        <Link href={`/admin/orders/${order.id}`} className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
