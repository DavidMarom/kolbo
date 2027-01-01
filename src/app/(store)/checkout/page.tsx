import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCart } from "@/cart/cookie";
import { getPendingOrder } from "@/checkout/cookie";
import { listShippingMethods } from "@/checkout/shipping-methods";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "פרטים ומשלוח" };

export default async function CheckoutPage() {
  const [cart, shippingMethods, order] = await Promise.all([
    getCart(),
    listShippingMethods(),
    getPendingOrder(),
  ]);
  const lines = cart.lines.filter(({ outOfStock }) => !outOfStock);
  if (lines.length === 0) redirect("/cart");

  return (
    <main>
      <h1>פרטים ומשלוח</h1>
      {shippingMethods.length === 0 ? (
        <p>
          עדיין אי אפשר להזמין, כי בחנות לא הוגדרו אפשרויות משלוח. המוצרים נשמרים בעגלה.{" "}
          <Link href="/cart">חזרה לעגלה</Link>
        </p>
      ) : (
        <CheckoutForm
          lines={lines.map(
            ({ variantId, productName, variantName, quantity, discount, lineTotal }) => ({
              id: variantId,
              productName,
              variantName,
              quantity,
              discount,
              lineTotal,
            }),
          )}
          linesTotal={cart.total}
          coupon={cart.coupon}
          hasOutOfStock={lines.length < cart.lines.length}
          hasLowered={lines.some(({ isLowered }) => isLowered)}
          shippingMethods={shippingMethods.map(({ id, name, price, freeAbove, isSelfPickup }) => ({
            id,
            name,
            price,
            freeAbove,
            isSelfPickup,
          }))}
          initialValues={
            order && {
              shippingMethodId: order.shippingMethodId ?? "",
              name: order.customerName ?? "",
              phone: order.customerPhone ?? "",
              email: order.customerEmail ?? "",
              city: order.deliveryCity ?? "",
              street: order.deliveryStreet ?? "",
              addressDetails: order.deliveryDetails ?? "",
              postalCode: order.deliveryPostalCode ?? "",
              taxId: order.customerTaxId ?? "",
              note: order.note ?? "",
            }
          }
        />
      )}
    </main>
  );
}
