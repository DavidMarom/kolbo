import { buffer } from "node:stream/consumers";
import { gunzipSync, gzipSync } from "node:zlib";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setUpMerchant } from "@/auth/setup";
import { findSessionMerchant, signIn } from "@/auth/sign-in";
import { exportBackup } from "@/backup/export";
import { BackupError, LEFT_OUT, listAppliedMigrations } from "@/backup/format";
import { addRestoreChunk, listStoreContent, restoreBackup, startRestore } from "@/backup/restore";
import { createProduct } from "@/catalog/products";
import { saveOptions } from "@/catalog/variants";
import { createCoupon } from "@/coupons/coupons";
import { getDb } from "@/db";
import {
  githubConnection,
  images,
  orderLines,
  orders,
  payments,
  products,
  restoreChunks,
  storeSettings,
  taxDocuments,
  variants,
} from "@/db/schema";
import { findTranzilaConnection, saveTranzilaSettings } from "@/payments/settings";
import { updateStoreSettings } from "@/store/settings";
import { findGitHubToken } from "@/updates/connection";
import { resetDb } from "./db";

const db = getDb();
const password = "correct-horse-battery";

beforeEach(async () => {
  await resetDb();
  vi.stubEnv("ADMIN_EMAIL", "merchant@example.com");
  vi.stubEnv("ADMIN_PASSWORD", password);
});

const order = {
  customerName: 'ישראל "ישראלי"',
  customerPhone: "0501234567",
  customerEmail: "customer@example.com",
  note: "שורה\nועוד \\ אחת 🎁",
  shippingMethodName: "איסוף עצמי",
  isSelfPickup: true,
  linesTotal: 5000,
  shippingPrice: 0,
  total: 5000,
};

/** A Store with something in the tables that are hard to copy. */
async function fillStore() {
  const product = await createProduct(
    {
      name: "חולצה",
      description: "",
      slug: undefined,
      categoryIds: [],
      variant: { price: 5000, compareAtPrice: 7000 },
    },
    // Every byte there is, so that a wrong encoding can't pass.
    { contentType: "image/png", data: Buffer.from(Array.from({ length: 256 }, (_, i) => i)) },
  );
  const { id } = product!;
  await createProduct({
    name: "כובע",
    description: "",
    slug: undefined,
    categoryIds: [],
    variant: { price: 3000, compareAtPrice: null },
    addOns: [{ productId: id, discountPercent: 20 }],
  });
  await saveOptions(id, [{ name: "מידה", values: [{ value: "S" }, { value: "M" }] }]);
  const [variant] = await db.update(variants).set({ stock: 0 }).returning();
  await updateStoreSettings(
    {
      name: "הבית של דנה",
      theme: "catalog",
      themeColors: { quiet: { primary: "#ffe066" } },
      titleFont: "suez",
      bodyFont: null,
      productColumns: 3,
      productImageShape: "portrait",
      productCorners: null,
      featuredProductId: id,
      bannerEnabled: true,
      bannerTitle: "קיץ",
      bannerText: null,
      bannerButton: "לחולצה",
      bannerProductId: id,
      bannerCategoryId: null,
      supportPhone: null,
      supportEmail: null,
      terms: null,
      popupEnabled: false,
      popupTitle: "מבצע",
      popupText: null,
      announcementEnabled: true,
      announcementText: "משלוח חינם",
      announcementLink: "/products",
      announcementColor: "#aa0000",
    },
    { contentType: "image/png", data: Buffer.from("logo") },
    { contentType: "image/png", data: Buffer.from("banner") },
  );

  const coupon = await createCoupon({
    code: "WELCOME",
    discountPercent: null,
    discountAmount: 1000,
    lastDay: "2027-01-31",
    maxUses: 100,
  });
  const now = new Date();
  const withCoupon = { couponId: coupon!.id, couponCode: "WELCOME", couponDiscount: 1000 };
  const [paid] = await db
    .insert(orders)
    .values({ ...order, ...withCoupon, total: 4000, status: "paid", paidAt: now })
    .returning();
  await db.insert(orders).values(order);
  await db.insert(orderLines).values({
    orderId: paid!.id,
    variantId: variant!.id,
    productName: "חולצה",
    options: [{ name: "מידה", value: "S" }],
    unitPrice: 5000,
    discount: 500,
    quantity: 1,
  });
  const [charge] = await db
    .insert(payments)
    .values({ orderId: paid!.id, kind: "charge", amount: 5000, providerResponse: { a: ["1"] } })
    .returning();
  await db
    .insert(payments)
    .values({ orderId: paid!.id, kind: "refund", amount: 5000, reversedPaymentId: charge!.id });
  await db.insert(taxDocuments).values({ orderId: paid!.id, kind: "receipt" });
}

/** Every row of every table that a Backup holds. */
async function everything() {
  const tables = await db.execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public' order by tablename`,
  );
  const content: Record<string, string[]> = {};
  for (const { name } of tables) {
    if (LEFT_OUT.includes(name)) continue;
    const rows = await db.execute<{ row: string }>(
      sql`select to_jsonb(t)::text as row from ${sql.identifier(name)} t order by 1`,
    );
    content[name] = rows.map(({ row }) => row);
  }
  return content;
}

const makeBackup = () => buffer(exportBackup());

/** Uploads the file in small parts, as the browser does with a large one. */
async function restore(file: Buffer) {
  const restoreId = await startRestore();
  const size = Math.ceil(file.length / 3);
  for (let i = 0; i < 3; i++) {
    await addRestoreChunk(restoreId, i, file.subarray(i * size, (i + 1) * size));
  }
  await restoreBackup(restoreId);
}

const appliedMigrations = () => db.transaction(listAppliedMigrations);

/** A file made by hand, with the migrations of another version. */
const makeFile = (migrations: number[], ...lines: object[]) =>
  gzipSync(
    [{ format: "kolbo-backup", version: 1, createdAt: "2026-12-27", migrations }, ...lines]
      .map((line) => `${JSON.stringify(line)}\n`)
      .join(""),
  );

describe("a Backup", () => {
  it("fills a new Store with everything the old one had", async () => {
    await fillStore();
    const before = await everything();
    for (const table of ["images", "variant_option_values", "order_lines", "payments"]) {
      expect(before[table]).not.toEqual([]);
    }
    const file = await makeBackup();

    await resetDb();
    const { token } = (await signIn("merchant@example.com", password))!;
    await db.insert(storeSettings).values({ name: "חנות חדשה" });
    await restore(file);

    const { merchants, ...after } = await everything();
    expect({ ...after, merchants: [] }).toEqual(before);
    expect(merchants).toHaveLength(1);
    expect(await findSessionMerchant(token)).toMatchObject({ email: "merchant@example.com" });
    expect(await db.$count(restoreChunks)).toBe(0);

    const [next] = await db.insert(orders).values(order).returning();
    expect(next!.orderNumber).toBe(1003);
    const schemas = await db.execute(
      sql`select 1 from pg_namespace where nspname = 'kolbo_before_restore'`,
    );
    expect(schemas).toHaveLength(0);
  });

  it("leaves the tables exactly as the migrations make them", async () => {
    const describeSchema = () =>
      db.execute(
        sql`select conrelid::regclass::text as name, conname, pg_get_constraintdef(oid) as definition
          from pg_constraint where connamespace = 'public'::regnamespace
          union all select tablename, indexname, indexdef from pg_indexes where schemaname = 'public'
          union all select table_name, column_name, concat(data_type, column_default, is_nullable)
          from information_schema.columns where table_schema = 'public'
          order by 1, 2, 3`,
      );
    const before = [...(await describeSchema())];
    await restore(await makeBackup());
    expect([...(await describeSchema())]).toEqual(before);
  });

  it("holds a merchant's address, and keeps the one who restores it signed in", async () => {
    await signIn("merchant@example.com", password);
    const file = await makeBackup();
    await resetDb();
    const { token } = (await signIn("merchant@example.com", password))!;
    await restore(file);
    expect((await everything()).merchants).toHaveLength(1);
    expect(await findSessionMerchant(token)).toBeDefined();
  });

  it("has no password in it, and keeps the one that the Merchant chose on the setup screen", async () => {
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.stubEnv("ADMIN_PASSWORD", "");
    const setUp = async (newPassword: string) => {
      const input = { email: "merchant@example.com", password: newPassword };
      expect(await setUpMerchant(input)).toBeDefined();
    };
    await setUp("the-old-store-password");
    const file = await makeBackup();
    expect(gunzipSync(file).toString()).not.toContain("scrypt:");

    await resetDb();
    await setUp("the-new-store-password");
    await restore(file);
    expect(await signIn("merchant@example.com", "the-new-store-password")).toBeDefined();
    expect(await signIn("merchant@example.com", "the-old-store-password")).toBeUndefined();
  });

  it("has no Tranzila keys in it, and keeps the ones that the new Store has", async () => {
    await saveTranzilaSettings({ terminal: "old", appKey: "old-key", secret: "old-secret" });
    const file = await makeBackup();
    expect(gunzipSync(file).toString()).not.toMatch(/old-key|old-secret/);

    await resetDb();
    await saveTranzilaSettings({ terminal: "new", appKey: "new-key", secret: "new-secret" });
    await restore(file);
    expect(await findTranzilaConnection()).toMatchObject({ terminal: "new", secret: "new-secret" });
  });

  it("has no GitHub token in it, and keeps the one that the new Store has", async () => {
    await db.insert(githubConnection).values({ token: "old-token" });
    const file = await makeBackup();
    expect(gunzipSync(file).toString()).not.toContain("old-token");

    await resetDb();
    await db.insert(githubConnection).values({ token: "new-token" });
    await restore(file);
    expect(await findGitHubToken()).toBe("new-token");
  });

  it("is refused by a Store that has something, which stays as it is", async () => {
    expect(await listStoreContent()).toEqual([]);
    const file = await makeBackup();
    await fillStore();
    expect(await listStoreContent()).toEqual(["קופונים", "הזמנות", "מוצרים"]);
    const before = await everything();
    await expect(restore(file)).rejects.toThrow("רק לחנות חדשה");
    expect(await everything()).toEqual(before);
    expect(await db.$count(restoreChunks)).toBe(0);
  });

  it("from an older version goes through the migrations that came later", async () => {
    const id = crypto.randomUUID();
    const product = { id, name: "חולצה", slug: "חולצה", description: "" };
    const at = { created_at: "2026-12-26T10:00:00+00:00", updated_at: "2026-12-26T10:00:00+00:00" };
    // Before 0006_stock, a Variant was marked Out of Stock by hand.
    const file = makeFile(
      (await appliedMigrations()).slice(0, 6),
      { table: "products", rows: 1 },
      { ...product, ...at },
      { table: "variants", rows: 2 },
      ...[true, false].map((out_of_stock, position) => ({
        id: crypto.randomUUID(),
        product_id: id,
        combination_key: String(position),
        price: 100,
        out_of_stock,
        position,
        ...at,
      })),
      { end: true },
    );
    await restore(file);
    const rows = await db.select().from(variants).orderBy(variants.position);
    expect(rows).toMatchObject([
      { stock: 0, outOfStock: true },
      { stock: null, outOfStock: false },
    ]);
    expect(await db.select().from(products)).toMatchObject([{ id, mainImageId: null }]);
  });

  it("from a newer version or another fork is refused", async () => {
    const applied = await appliedMigrations();
    await expect(restore(makeFile([...applied, Date.now()], { end: true }))).rejects.toThrow(
      "בגרסה חדשה יותר",
    );
    await expect(restore(makeFile([1, ...applied.slice(1)], { end: true }))).rejects.toThrow(
      "בגרסה חדשה יותר",
    );
  });

  it("that is damaged, or isn't one, changes nothing", async () => {
    await fillStore();
    const file = await makeBackup();
    await resetDb();
    await db.insert(storeSettings).values({ name: "חנות חדשה" });
    const before = await everything();

    const text = gunzipSync(file).toString();
    const wrongByte = Buffer.from(file);
    wrongByte[wrongByte.length - 6]! ^= 1; // In the checksum, which is read last.
    const damaged = [
      file.subarray(0, file.length / 2),
      wrongByte,
      gzipSync(text.slice(0, text.lastIndexOf('{"end"'))),
      gzipSync(`${text}more\n`),
      gzipSync(text.replace('{"table":"products"', '{"table":"sessions"')),
    ];
    for (const [i, bad] of damaged.entries()) {
      await expect(restore(bad), `file ${i}`).rejects.toThrow("פגום");
    }
    for (const other of [Buffer.from("not a backup"), gzipSync('{"a":1}\n'), Buffer.from("")]) {
      await expect(restore(other)).rejects.toThrow(BackupError);
    }
    // Refused by the database and not by the format.
    await expect(
      restore(gzipSync(text.replaceAll('"price": 5000', '"price": -1'))),
    ).rejects.toThrow();

    expect(await everything()).toEqual(before);
    expect(await db.$count(restoreChunks)).toBe(0);
  });

  it("holds many images, larger than one part of the reading", async () => {
    const data = Buffer.alloc(1_500_000, "kolbo");
    await db.insert(images).values(Array.from({ length: 9 }, () => ({ contentType: "a", data })));
    const file = await makeBackup();
    await resetDb();
    await restore(file);
    const rows = await db.select().from(images).where(eq(images.contentType, "a"));
    expect(rows).toHaveLength(9);
    expect(rows.every((row) => row.data!.equals(data))).toBe(true);
  });

  it("whose download stops doesn't hold on to the database", async () => {
    const data = Buffer.alloc(1_500_000, "kolbo");
    await db.insert(images).values(Array.from({ length: 9 }, () => ({ contentType: "a", data })));
    const file = exportBackup();
    await new Promise((resolve) => file.once("readable", resolve));
    file.destroy();
    await vi.waitFor(async () => {
      const open = await db.execute(
        sql`select 1 from pg_stat_activity
          where datname = current_database() and state like 'idle in transaction%'`,
      );
      expect(open).toHaveLength(0);
    });
  });
});
