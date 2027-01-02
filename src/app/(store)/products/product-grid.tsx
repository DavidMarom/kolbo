import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { imageUrl } from "@/catalog/images";
import type { listProducts } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import { getStore } from "@/store/settings";
import { Price, SaleBadge } from "./price";
import styles from "./products.module.css";

type Props = {
  products: Awaited<ReturnType<typeof listProducts>>;
  /** The level of the Products' names, one below the title above the grid. */
  heading?: "h2" | "h3";
};

/** A list of Products, in the Theme's look and with what the Merchant chose instead of parts of it. */
export async function ProductGrid({ products, heading: Heading = "h2" }: Props) {
  const { productColumns, productImageShape, productCorners } = await getStore();
  return (
    <ul
      className={styles.grid}
      data-columns={productColumns ?? undefined}
      data-image-shape={productImageShape ?? undefined}
      data-corners={productCorners ?? undefined}
      style={productColumns ? ({ "--columns": productColumns } as CSSProperties) : undefined}
    >
      {products.map(({ id, name, slug, variants, mainImageId }) => {
        const { variant, from, imageId } = summarizeVariants(variants, mainImageId);
        return (
          <li key={id} className={styles.card}>
            <div className={styles.cardImage}>
              {imageId ? (
                // No alt text, because the Product's name is right below.
                <Image src={imageUrl(imageId)} alt="" fill unoptimized />
              ) : (
                <span aria-hidden="true">{[...name][0]}</span>
              )}
              {!from && variant?.compareAtPrice && <SaleBadge />}
            </div>
            <Heading>
              <Link href={`/products/${slug}`}>{name}</Link>
            </Heading>
            {variant && <Price variant={variant} from={from} />}
          </li>
        );
      })}
    </ul>
  );
}
