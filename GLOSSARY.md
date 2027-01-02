# Kolbo (כלבו)

An open-source, Hebrew-only (RTL) e-commerce platform that people download, deploy themselves and modify, in place of WordPress or Shopify.

## People

**Store Operator**:
The technical person who deploys a Store, sets its environment configuration and may change its source code.
_Avoid_: admin, developer, installer

**Merchant**:
The non-technical person who runs a Store day to day through the Admin Panel (מנהל). A Store can have several, all with the same rights. They may be the same person as the Store Operator, but the role is different.
_Avoid_: store owner, admin, seller, vendor

**Customer**:
A person who buys from a Store. They check out as a guest and have no account.
_Avoid_: shopper, buyer, user, client

## Platform

**Kolbo**:
The open-source platform itself, meaning the code that anyone can download, deploy and modify. It is not a single store.
_Avoid_: the app, the system

**Store**:
One deployment of Kolbo: one domain, one catalog, one Admin Panel. A deployment never holds more than one Store.
_Avoid_: shop, site, tenant, instance

**Business Type**:
The Merchant's tax status, which is either licensed dealer (עוסק מורשה, charges VAT) or exempt dealer (עוסק פטור, no VAT). It decides which tax document an Order produces. Prices always include VAT.
_Avoid_: tax mode, VAT setting

**Admin Panel**:
The private area of a Store where the Merchant customizes its design and manages its products and pages.
_Avoid_: dashboard, back office, admin page

**Today Screen**:
The first screen of the Admin Panel (מה קורה היום): the sales of today, this week and this month, the Paid Orders that wait to be Fulfilled, and the Variants with Low Stock or Out of Stock.
_Avoid_: dashboard, home, overview

**Backup**:
One file with everything a Store has: its catalog, images, Orders, payments and settings (גיבוי). It holds Customers' personal details. It doesn't hold the environment configuration, the Merchants' passwords or the keys to the Payment Clearing Provider.
_Avoid_: dump, snapshot, export (that's the action)

**Restore**:
Filling a new Store with everything in a Backup (ייבוא). A Store that already has Products, Categories, Shipping Methods, Coupons or Orders refuses it.
_Avoid_: import (in code), sync, merge

**Release**:
A version of Kolbo that Stores can update to, such as 0.2.0, with its notes in Hebrew (גרסה). Every merge to `main` makes one.
_Avoid_: update (that is what a Store does), build, upgrade

## Catalog & content

**Product**:
A physical item the Store sells. It owns one or more Variants.
_Avoid_: item, SKU, listing

**Variant**:
One purchasable version of a Product: one combination of its option values (for example, size M in red), with its own price and optional image. A Product with no options has exactly one default Variant. Customers always buy Variants, never Products.
_Avoid_: SKU, option, model

**Main Image**:
The image that stands for a Product with several images (תמונה ראשית), in lists and when its page opens. It is always the image of one of its Variants: the one that the Merchant chooses, or the first.
_Avoid_: cover, primary image, thumbnail

**Option**:
Something a Product comes in several of, such as size or color, with its list of values. The Merchant defines the Options of each Product, and every combination of their values is a Variant.
_Avoid_: attribute, property

**Category**:
A flat, named group of Products for browsing. A Product can be in several Categories, and Categories don't nest.
_Avoid_: collection, tag, department

**Compare-at Price**:
An optional earlier price on a Variant, shown crossed out next to its current price to show a sale.
_Avoid_: sale price, original price, discount

**Add-on**:
A Product that the Merchant attaches to another Product, with a discount in percent for whoever buys the two together (מוצר נלווה). A Product can have several, each with its own discount. It goes one way: a case can be an Add-on of a phone without the phone being one of the case.
_Avoid_: bundle, upsell, cross-sell, related product

**Stock**:
How many of a Variant are left to sell (כמות במלאי). The Merchant sets it, and it goes down when an Order is Paid. A Variant with no Stock set is sold with no limit.
_Avoid_: inventory, stock level, quantity (that's how many a Customer orders)

**Out of Stock**:
A Variant whose Stock is 0, so it can't be bought (אזל מהמלאי).
_Avoid_: sold out, unavailable

**Low Stock**:
A Variant with 3 or fewer left that isn't Out of Stock yet (עומד להיגמר). The Today Screen lists these so that the Merchant can restock. A Variant with no Stock set never has Low Stock.
_Avoid_: running out, almost sold out

**Page**:
A static content page of a Store, such as About, Contact, Terms of Use (תקנון) or the accessibility statement (הצהרת נגישות). Pages have no blog posts and no commerce.
_Avoid_: post, article, content

## Design

**Store Name**:
The name the Merchant gives the Store (שם החנות), shown in the storefront and in the browser tab. Until they set one, the storefront shows "כלבו".
_Avoid_: site title, brand

**Theme Settings**:
The Store-wide look the Merchant controls: logo, Theme, colors, fonts, and how the lists of Products look.
_Avoid_: appearance, branding

**Theme**:
One of the ready-made looks of the storefront that come with Kolbo (ערכת עיצוב): quiet (שקט), colorful (צבעוני) or catalog (קטלוג). It sets the colors, the fonts and the layout, and never what the Store sells. The Merchant can change its **Primary Color** (צבע ראשי: buttons, header, footer) and **Secondary Color** (צבע משני: the background of the big image or the deals), and each Theme keeps its own two. The Merchant can also replace its fonts, one for titles (פונט לכותרות) and one for text (פונט לטקסט), and that choice stays when the Theme changes. A new Store has the quiet one.
_Avoid_: template, skin, design

**Featured Product**:
The one Product in the big image at the top of the homepage: the newest, or one that the Merchant chooses.
_Avoid_: hero product, promoted product

**Homepage Banner**:
The Merchant's own image, title, text and button at the top of the homepage (באנר בראש עמוד הבית), in place of the Featured Product. The Merchant turns it on and off, and its content is kept while it's off.
_Avoid_: hero, slider, promo

**Entry Pop-up**:
A message with a title and a text that opens over the storefront when a Customer enters it (פופ-אפ בכניסה לחנות). The Merchant turns it on and off, and its content is kept while it's off.
_Avoid_: modal, banner, popover, announcement

**Announcement Bar**:
A colored bar with one short message, and optionally a link, above the header of every storefront page (פס הודעה). The Merchant turns it on and off, and its content is kept while it's off.
_Avoid_: banner, top bar, notice, ticker

**Section**:
One block of the homepage (אזור): the big image, the Products on sale, the Products, the Categories, or a text that the Merchant wrote. The Merchant changes the order of the Sections and hides any of them in the Admin Panel.
_Avoid_: block, widget, component

## Ordering

**Cart**:
The Variants a Customer has chosen, each with a quantity, before they become an Order (עגלת קניות). It keeps no prices, so it always shows the current ones.
_Avoid_: basket, bag

**Coupon**:
A code that gives a discount on the Variants in a Cart to whoever types it (קופון), in percent or in shekels. It can have a last day and a limit on how many Paid Orders use it.
_Avoid_: promo code, voucher, discount code

**Order**:
A Customer's purchase of one or more Variants with one Shipping Method. It moves through `pending payment → paid → fulfilled`, or ends in `cancelled`.
_Avoid_: purchase, transaction, sale

**Order Line**:
One Variant in an Order with its quantity. It copies the Product name, option values and price at checkout, so later catalog changes don't affect it.
_Avoid_: order item, line item

**Order Number**:
The short sequential number of an Order (#1001, #1002…), shown to the Customer and on the Tax Document. A Customer finds their Order with the Order Number plus their phone number.
_Avoid_: order ID, reference

**Anonymize**:
Removing a Customer's personal details from their Orders when they ask, while keeping the Orders and their amounts for tax records. Kolbo never deletes Customer data automatically.
_Avoid_: delete customer, forget, purge

**Paid**:
The point when the Payment Clearing Provider confirms the charge. The tax invoice/receipt is issued at that moment.

**Fulfilled**:
The Order has been shipped or picked up by the Customer.
_Avoid_: shipped, completed, delivered

**Cancelled**:
The Order is void. If it was Paid, the full amount is refunded and its Tax Document is cancelled: with a credit invoice (חשבונית זיכוי) and a negative receipt (קבלה שלילית) for a licensed dealer, or only a negative receipt for an exempt dealer. There are no partial refunds.
_Avoid_: refunded, voided

**Abandoned**:
The reason an Order is Cancelled when it stays unpaid in `pending payment` for 24 hours. Nothing was charged, so there's no refund and no credit invoice.
_Avoid_: expired, timed out

**Tax Document**:
The legal document the Invoicing Provider issues for a Paid Order: a tax invoice/receipt for a licensed dealer, or a receipt for an exempt dealer. A Tax Document can be `pending` (being retried) without blocking the Order.
_Avoid_: invoice (when the document type isn't the point), receipt

**Allocation Number**:
The number the Tax Authority assigns to a tax invoice above a set amount (מספר הקצאה). A business Customer needs it to deduct the VAT. A Tax Document is valid without one.
_Avoid_: confirmation number, assignment number

**Shipping Method**:
A delivery option that the Merchant defines, with a name, a price and an optional total above which it's free. Self-pickup (איסוף עצמי) is one Shipping Method.
_Avoid_: shipping rate, delivery option, carrier

## Integrations

**Payment Clearing Provider**:
The outside company that processes card payments for a Store (חברת סליקה). For now this is always Tranzila.
_Avoid_: clearance company, payment gateway

**Installments**:
Splitting a card payment into several monthly charges (תשלומים). The Merchant sets the maximum number allowed.
_Avoid_: payment plan, split payment

**Invoicing Provider**:
The outside service that issues the legally required Israeli tax documents (חשבונית מס/קבלה) for a Store. For now this is always Green Invoice (Morning).
_Avoid_: accounting, billing
