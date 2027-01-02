# Kolbo v1 scope

What v1 includes, settled in the design session of 2026-12-25. Terms in **bold** are defined in [GLOSSARY.md](../GLOSSARY.md), and the reasons for the big decisions are in [adr/](adr/).

## Setup and deployment

- One Next.js (App Router, TypeScript) app serves both the storefront and the Admin Panel. Data is in Postgres through Drizzle (ADR-0005).
- The main path is Docker plus Postgres. A one-click Vercel deploy is documented as another path. Don't assume a persistent disk.
- The Store Operator sets these env variables: Postgres and Green Invoice. Tranzila, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and S3-compatible storage are optional.
- Images are stored in Postgres and served through a cached route. If S3 env variables are set, they're stored in the bucket instead (the bucket isn't built yet).
- Kolbo sends no email for now, so no SMTP setup is needed (decided 2026-12-26). When email is added, it goes out through generic SMTP.

## Admin Panel access

- The first visit to the Admin Panel of a new Store shows a setup screen, where the first Merchant chooses an email address and a password of at least 12 characters. They are kept in the database, the password only as a hash (decided 2026-12-29).
- The setup screen works once, and asks for nothing else. Until it's done, whoever opens it first becomes the Merchant. A one-time code from the server's log was tried and dropped, because it was too technical for the people who install Kolbo (decided 2026-12-29).
- If the Store Operator sets `ADMIN_EMAIL` and `ADMIN_PASSWORD` in env, there is no setup screen and these two sign in (decided 2026-12-26). When that Merchant changes the password in the Admin Panel, the new one is kept in the database and replaces that `ADMIN_PASSWORD`. Setting a different `ADMIN_PASSWORD` comes first again, which is the way back in after a forgotten password.
- Any Merchant can add more Merchants, with an address and a first password, and delete them (decided 2027-01-02). All have equal rights, with no roles. Nobody can delete themselves or `ADMIN_EMAIL`, so there is always someone who can sign in.
- Each Merchant can change their own password, which needs the current one and signs them out of every other browser.

## Today Screen

- Signing in opens the **Today Screen** (decided 2027-01-01). Kolbo sends no email about a new Order, so this is where the Merchant sees what needs attention.
- Sales are the totals of the Orders that were Paid today, this week (from Sunday) and this month, in Israel time and with shipping. An Order that was Cancelled after it was Paid doesn't count.
- It lists the Paid Orders that wait to be Fulfilled, the longest wait first, and the Variants with **Low Stock** (3 or fewer left), followed by the ones that are Out of Stock. Each list shows up to 10.

## Backup

- The Merchant can download a **Backup** of the whole Store as one file, and **Restore** it in a new Store on another server (decided 2026-12-27).
- A Restore works only in a Store with no Products, Categories, Shipping Methods, Coupons or Orders, so it never deletes them. It replaces the settings. It either succeeds as a whole or changes nothing.
- A Backup from an older version of Kolbo can be restored, and one from a newer version is refused (ADR-0006).
- The file isn't encrypted, and it holds Customers' personal details. The env variables, the Merchants' passwords and the connection to Tranzila aren't in it.

## Updates

- A screen in the Admin Panel shows the installed version and what is new in each later **Release** (decided 2027-01-02). The Today Screen says when there is one.
- A Store that Vercel deploys from its own GitHub repository is updated from that screen, with a GitHub token that the Merchant enters once (ADR-0007). If the Store's code was changed in the same files as the Release, nothing is updated.
- Any other Store sees how to update it on the server. A Store that is deployed from Kolbo's own repository gets every Release by itself.

## Catalog

- A **Product** is a physical item. Its option values (for example Size × Color) produce one **Variant** per combination. A Product with no options has one default Variant.
- Each Variant has its own price (VAT included), an optional **Compare-at Price**, an optional image and an optional **Stock** (decided 2026-12-26). A Stock of 0 is **Out of Stock**, and an empty one is sold with no limit.
- When a Product's Variants have more than one image, the Merchant chooses the **Main Image** in the Product form (decided 2026-12-27). It shows on the homepage, in lists and for a Variant that has no image. The Product's page opens on a Variant that has it, unless all of those are Out of Stock and another can be bought. With no choice, it is the first image.
- The Product form offers color and size, each of them optional, with a Stock for every combination. A Product with neither has one Stock. Other options are added on the options page.
- Stock goes down when an Order is Paid, not when it's made, so an unpaid Order holds nothing back. If two Customers pay for the last one, both Orders are Paid, the Stock stops at 0, and the Order shows the Merchant how many are missing.
- Stock that the Merchant didn't change in a form isn't saved with it, so a sale made meanwhile isn't undone.
- The Merchant can attach **Add-ons** to a Product in its form: other Products, each with its own discount of 1 to 100 percent (decided 2026-12-31). The Product's page offers the ones that are in stock, to add to the Cart with it.
- **Categories** are flat, and a Product can be in several.
- Slugs for Products, Categories and Pages are in Hebrew. They're generated automatically from the name and the Merchant can edit them. Route prefixes are in English (`/products/חולצה-כחולה`).
- Storefront search is a case-insensitive substring match on Product names and descriptions.

## Content and design

- **Pages**: static content pages. Ship templates for About, Contact, Terms (תקנון) and an accessibility statement (הצהרת נגישות). Until Pages are built, the Merchant writes the Terms of Use as plain text in the settings screen. They show at `/terms`, with a link in the footer, and with no text there is no page and no link.
- The Merchant can set a phone number and an email address for customer service in the settings screen. The footer shows each one that is set.
- The Merchant sets the **Store Name** and the logo in the Admin Panel's settings screen. Both are optional. The logo takes the place of the name in the header, and the name stays in the footer, the browser tab and as the logo's alt text. With no name, the storefront shows "כלבו".
- Kolbo's own logo is in the Admin Panel and on its sign-in page, not in the storefront. Its favicon is on every page.
- **Theme Settings**: logo, Theme, colors, fonts, lists of Products.
- The Merchant picks one of three **Themes** in the settings screen, and it applies to the whole storefront for every Customer (decided 2026-12-26). Quiet (שקט) is the default. Colorful (צבעוני) has strong colors and Category tiles. Catalog (קטלוג) puts the Categories beside the Products and the ones on sale at the top of the homepage.
- The Merchant can change two colors of each **Theme** in the settings screen, a Primary Color and a Secondary Color. Each Theme keeps its own two, also while another Theme is chosen. The text on them turns black or white, whichever can be read. The Theme's own two are in `src/store/themes.ts`.
- The Merchant can choose a font for the titles and a font for the text in the settings screen, from a short list of Hebrew fonts that come with Kolbo. Until they do, each is the Theme's own. A choice applies in every Theme. Fonts with one weight are offered only for titles. The list and the Themes' own fonts are in `src/store/fonts.ts`.
- The Merchant can change how every list of Products looks (the homepage, all Products, a Category): how many are in a row (2 to 6), the shape of the images (square, portrait, landscape) and their corners (straight, rounded). Each starts as "as in the Theme", and a choice applies in every Theme. The number is the most in a row: fewer fit on a narrow screen, and on a phone the catalog Theme keeps one. The Product page isn't affected.
- Until the other colors can be set, each Theme sets them with the CSS variables at the top of `src/app/(store)/store.module.css`.
- The homepage is an ordered list of **Sections** (decided 2027-01-02): the big image, the Products, the Categories, and up to 20 texts that the Merchant writes. On the homepage screen of the Admin Panel the Merchant changes their order, hides any of them, and adds texts. At least one always shows. The order is for the whole Store and stays when the Theme changes. Until the Merchant saves one, each Theme has its own.
- Two places don't follow the order: the catalog Theme keeps the Categories at the side, and on a phone the quiet Theme keeps the links to them near the top. Hiding the Categories hides these too.
- The big image shows the Featured Product, and the Products are the next 8. The Merchant picks the **Featured Product** in the settings screen: the newest Product (the default) or a specific one. If the chosen Product has no image or is Out of Stock, the newest one that has an image and can be bought takes its place. The catalog Theme has no Featured Product, and its big image shows only when there is a Homepage Banner. It has up to 2 Products on sale and every Product.
- The Merchant can set a **Homepage Banner** in the settings screen: an image, a title, and optionally a text and a button (decided 2027-01-02). It takes the place of the Featured Product, which stays the default. In the catalog Theme it is a lower banner. The button leads to every Product, to a Category or to a Product, and back to every Product if that one is deleted. Turning the banner off keeps its content.
- The Merchant can set an **Entry Pop-up** in the settings screen: a title, a text and a checkbox that turns it on (decided 2027-01-01). Turning it off keeps its content. A Customer sees it once in each visit (a browser tab), on whichever page they enter, and again if its content changes. It doesn't open during the checkout.
- The Merchant can set an **Announcement Bar** in the settings screen: a message of up to 150 characters, an optional link, a color and a checkbox that turns it on (decided 2027-01-02). Turning it off keeps its content. It shows above the header of every storefront page, including the checkout, and Customers can't close it. Its text turns black or white, whichever can be read on the color.
- The storefront must meet WCAG 2.0 AA (IS 5568) before release. The Admin Panel gets reasonable effort.

## Cart

- The **Cart** is kept in a cookie in the Customer's browser, for 30 days from its last change. Nothing about it is stored in the database.
- It holds up to 50 different Variants and up to 99 of each. It always shows current prices.
- A Customer can't order more than the Stock. If it goes down below what is in the Cart, the quantity is lowered and the Cart says so.
- A Variant that goes Out of Stock stays in the Cart, marked and left out of the total. One that is deleted disappears from it.

- An **Add-on** gets its discount while its Product is in the Cart too, however it was added. Each unit of the Product discounts one unit of each of its Add-ons, and further units cost the full price. If two Products have the same Add-on, the larger discount is used first. A Product that is Out of Stock discounts nothing.
- The discount is off the Add-on's current price, and an Order Line keeps it, so later changes don't affect the Order. Free shipping is decided by the total after discounts.

## Coupons

- The Merchant adds **Coupons** in the Admin Panel (decided 2027-01-01): a code, a discount in whole percent or in shekels, an optional last day, and an optional limit on the number of uses by all Customers together. The code has no difference between upper and lower case.
- The Customer types the code in the Cart, one Coupon at a time. The field shows only when the Store has a Coupon that hasn't ended. The browser remembers the code in a cookie, and every page checks it again.
- The discount is off the total of the Variants, after Add-on discounts and never more than that total. It isn't off the shipping. Free shipping is decided by the total after it.
- A Coupon is used when an Order is Paid, like the Stock, so an unpaid Order holds nothing back. It's checked again right before payment. If several Customers pay at the same moment, a limited Coupon can be used a few more times than its limit.
- Each phone number can use a Coupon once (decided 2027-01-02). It's checked when the Customer goes on from the details, and again right before payment. The number isn't verified, so someone who gives another one can use the Coupon again. This is known and accepted, because verifying would need a paid SMS provider and another step. A number that was Anonymized no longer counts.
- An Order keeps the code and the discount, so changing or deleting a Coupon doesn't affect it. An unpaid Order whose Coupon can't be used any more goes back to the Cart.
- If a Coupon covers the whole Order, with the shipping, the Customer completes it without paying.

## Checkout

- **Customers** check out as guests only.
- Required fields: full name, phone, email, and a delivery address unless the Shipping Method is self-pickup. Optional fields: an ID or company number (ת.ז./ח.פ.) for the Tax Document, and an order note.
- The Merchant defines **Shipping Methods**: a name, a price and an optional total above which it's free. Self-pickup is one of them.
- Phone numbers must be Israeli, and are stored as digits only. An ID or company number is checked by its check digit.
- Going on from the details to the payment step saves an Order that is `pending payment`, with its prices fixed. If the Customer goes back and changes something, the same Order is replaced. The browser remembers it in a cookie for 24 hours, and the Cart stays until the Order is Paid.
- The Merchant enters the connection to Tranzila (terminal, app key and secret) in the Admin Panel, and can change it there (decided 2026-12-29). The three env variables also work, but what is saved in the Admin Panel comes first. The secret is never sent to the browser.
- Until Tranzila is connected, the rest of the checkout works, and the payment step shows an error in place of the payment form (decided 2026-12-26).
- Payment goes through Tranzila's hosted payment page, so card data never touches the Store. **Installments** are allowed up to a maximum the Merchant sets (default 1, and the only one until that setting is built). Bit and wallets appear only if Tranzila's hosted page offers them with no extra code.

## Orders

- An **Order** moves through `pending payment → paid → fulfilled`, or ends in `cancelled`.
- Except for an Order that its Coupon covers in full, only Tranzila's server-to-server notification marks an Order **Paid**, and only after the Store finds the transaction through Tranzila's API: a successful charge of exactly the Order's total, not used before. The browser redirect only displays the result.
- A charge that doesn't pay for its Order (a second one, or one for an Order that changed or was cancelled) is recorded and shown to the Merchant, who refunds it at Tranzila.
- An Order still `pending payment` after 24 hours is cancelled as **Abandoned**. Nothing is refunded and there is no Tax Document to cancel. The app checks for these itself, when it starts, every 5 minutes, and when the Merchant opens the Orders screen. On Vercel, which can't run a timer, only the last of these applies.
- The Merchant sees all Orders in the Admin Panel, newest first and filtered by status, and marks a Paid Order as Fulfilled. That can't be undone.
- Cancelling a Paid Order refunds it in full through Tranzila and cancels its Tax Document (see [Tax Documents](#tax-documents)). There are no partial refunds.
- Each Order has a sequential **Order Number** (#1001…). A Customer can check an Order's status with the Order Number plus their phone number.

## Tax Documents

- The Merchant's **Business Type** decides the document type: a tax invoice/receipt for a licensed dealer (עוסק מורשה), or a receipt for an exempt dealer (עוסק פטור).
- A **Tax Document** is issued through Green Invoice when an Order becomes Paid.
- Cancelling a Paid Order cancels its Tax Document. A licensed dealer issues two documents: a credit invoice (חשבונית זיכוי) and a negative receipt (קבלה שלילית). An exempt dealer issues only a negative receipt.
- An **Allocation Number** (מספר הקצאה) applies to a licensed dealer's tax invoice/receipt of at least 5,000 ILS before VAT when the Customer is a business. Green Invoice requests it automatically if the Merchant's account is connected to the Tax Authority and the document carries the Customer's company number. The connection expires every 3 months.
- A missing Allocation Number never blocks the Order or the Tax Document. If the request fails, the Merchant is alerted in the Admin Panel.
- If Green Invoice fails, the Order stays Paid and the Tax Document stays `pending`, retried automatically. After N failures the Merchant is alerted in the Admin Panel. Once email is added, the confirmation email goes out without the document link, and a second email carries it once it's issued.

## Notifications

Deferred until email is added. Then, by email only:
- An order confirmation to the Customer, with the Tax Document link.
- A new-Order alert to the Merchant.

## Marketing and privacy

- The Merchant can enter a GA4 ID and a Meta Pixel ID. A cookie-consent banner appears only when one of them is set.
- The Merchant can **Anonymize** a Customer on request. Orders and amounts are kept, since tax law requires records for 7 years. Nothing is deleted automatically.

## Not in v1

Digital products and services, Customer accounts, nested Categories, partial refunds, blog posts, SMS/WhatsApp, Merchant roles, other payment or invoicing providers, shipping-company integrations, i18n or LTR, Hebrew-aware search, a drag-and-drop page builder, and a plugin system.

## Provider integration

Checked against the providers' public docs on 2026-12-25.

Tranzila:

- The hosted payment page is embedded as an iframe from [`directng.tranzila.com`](https://docs.tranzila.com/docs/payments-and-billing/iframe-integration-directng). The older `direct.tranzila.com` address is deprecated. A full redirect is [documented](https://docs.tranzila.com/docs/payments-and-billing/iframe-integration) only for the older page.
- The [server-to-server notification](https://docs.tranzila.com/docs/vibe-coding/closing-an-order-in-base44-using-notify-page) is a form-encoded `POST`. `Response=000` means success. Tranzila resends it unless the Store answers `OK` with status 200, so handling it must be idempotent.
- `POST /v1/transactions` gives the amount in agorot (15 shekels is `1500`), while the hosted page takes shekels. This isn't documented; it was seen in the first charge on a test terminal, 2026-12-30.
- [Handshake](https://docs.tranzila.com/docs/payments-and-billing/handshake-v2) locks the amount before payment. Its token lasts 20 minutes and needs Tranzila's token module.
- [Card refunds](https://docs.tranzila.com/docs/payments-and-billing/tranzila-transactions-api-1/create-a-credit-card-transaction) need the original transaction ID and authorization number. [Bit refunds](https://docs.tranzila.com/docs/payments-and-billing/bit-api/bit-refund) use a separate endpoint.
- Installments use `cred_type=8` with `maxpay`.

Green Invoice ([API reference](https://developers.morning.co/api)):

- Document types: 320 tax invoice/receipt, 400 receipt, 330 credit invoice.
- `linkedDocumentIds` with `linkType: "cancel"` marks a document as cancelling another.
- The Allocation Number isn't in the response that creates a document. Read it from the document afterwards.
- A sandbox exists, with its own API keys. The API needs the Best plan or higher.

## Ask the providers before building on them

The public docs don't settle these:

- Tranzila: how to verify that a notification really came from Tranzila (until they answer, each one is checked through the API, whose [response fields](https://docs.tranzila.com/docs/reports/tranzila-transaction-reports-api/gettransactions) are documented only for a sibling endpoint), which ID from the hosted page a refund refers to, and whether a refund works without a card token and expiry date.
- Green Invoice: how to issue a negative receipt through the API, and how to avoid issuing a document twice when a request times out.
