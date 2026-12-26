/**
 * Where Tranzila sends the Customer after paying. It loads inside the payment iframe, so it moves the
 * whole tab on. It only displays: the result in the address proves nothing, and marks nothing Paid.
 *
 * Tranzila gets here with a POST from another site, so the browser sends no cookies with it.
 */
function moveOn(request: Request) {
  const success = new URL(request.url).searchParams.get("result") === "success";
  const next = success ? "/checkout/complete" : "/checkout/payment?failed=1";
  return new Response(
    `<!doctype html>
<html lang="he" dir="rtl">
<meta charset="utf-8">
<title>ממשיכים</title>
<script>window.top.location.replace(${JSON.stringify(next)})</script>
<p><a href="${next}" target="_top">להמשך</a></p>
</html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

export { moveOn as GET, moveOn as POST };
