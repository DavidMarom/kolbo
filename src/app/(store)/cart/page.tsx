import type { Metadata } from "next";
import { getCart } from "@/cart/cookie";
import { imageUrl } from "@/catalog/images";
import { hasCoupons } from "@/coupons/coupons";
import { CartLines } from "./cart-lines";

export const metadata: Metadata = { title: "עגלת קניות" };

export default async function CartPage() {
  const [{ lines, total, totalAfterCoupon, coupon, hasDeleted }, canHaveCoupon] = await Promise.all([
    getCart(),
    hasCoupons(),
  ]);
  return (
    <main>
      <h1>עגלת קניות</h1>
      {hasDeleted && <p>חלק ממה שהיה בעגלה כבר לא נמכר בחנות, ולכן הוסר ממנה.</p>}
      <CartLines
        lines={lines.map(({ imageId, ...line }) => ({
          ...line,
          imageUrl: imageId ? imageUrl(imageId) : undefined,
        }))}
        total={total}
        totalAfterCoupon={totalAfterCoupon}
        coupon={coupon}
        canHaveCoupon={canHaveCoupon || coupon !== null}
      />
    </main>
  );
}
