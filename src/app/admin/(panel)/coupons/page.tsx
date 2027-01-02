import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { formatPrice } from "@/catalog/price";
import { couponState, type CouponState, listCoupons } from "@/coupons/coupons";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "קופונים" };

const stateLabels: Record<CouponState, string> = {
  active: "פעיל",
  ended: "הסתיים",
  used_up: "נוצל עד הסוף",
};

/** 2027-01-31 is 31.1.2027. */
const formatDay = (day: string) => day.split("-").map(Number).reverse().join(".");

export default async function AdminCouponsPage({ searchParams }: PageProps<"/admin/coupons">) {
  await requireMerchant();
  const [{ added, updated, deleted }, coupons] = await Promise.all([searchParams, listCoupons()]);
  const saved = coupons.find(({ id }) => id === (added ?? updated));

  return (
    <>
      <div className={styles.titleRow}>
        <h1>קופונים</h1>
        <Link href="/admin/coupons/new" className={styles.primary}>
          הוספת קופון
        </Link>
      </div>
      {saved && (
        <p role="status" className={styles.notice}>
          הקופון <bdi>{saved.code}</bdi> {added ? "נוסף" : "עודכן"}.
        </p>
      )}
      {deleted && (
        <p role="status" className={styles.notice}>
          הקופון נמחק.
        </p>
      )}
      {coupons.length === 0 ? (
        <p>עדיין אין קופונים. אחרי שמוסיפים אחד, בעגלת הקניות מופיע שדה להקלדת הקוד.</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">קוד</th>
                <th scope="col">הנחה</th>
                <th scope="col">בתוקף עד</th>
                <th scope="col">שימושים</th>
                <th scope="col">מצב</th>
                <th scope="col">פעולות</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((coupon) => {
                const { id, code, discountPercent, discountAmount, lastDay, maxUses, uses } =
                  coupon;
                const state = couponState(coupon);
                return (
                  <tr key={id}>
                    <td>
                      <Link href={`/admin/coupons/${id}`}>
                        <bdi>{code}</bdi>
                      </Link>
                    </td>
                    <td>
                      {discountPercent !== null
                        ? `${discountPercent}%`
                        : formatPrice(discountAmount ?? 0)}
                    </td>
                    <td>{lastDay === null ? "ללא הגבלה" : formatDay(lastDay)}</td>
                    <td>{maxUses === null ? uses : `${uses} מתוך ${maxUses}`}</td>
                    <td>
                      <span className={styles.status} data-status={state}>
                        {stateLabels[state]}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Link href={`/admin/coupons/${id}`} aria-label={`עריכה: ${code}`}>
                          עריכה
                        </Link>
                        <Link className={styles.dangerLink} href={`/admin/coupons/${id}/delete`} aria-label={`מחיקה: ${code}`}>
                          מחיקה
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
