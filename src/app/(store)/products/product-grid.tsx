import Image from "next/image";
import Link from "next/link";
import { imageUrl } from "@/catalog/images";
import type { listProducts } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import { Price, SaleBadge } from "./price";
import styles from "./products.module.css";

type Props = {
  products: Awaited<ReturnType<typeof listProducts>>;
  /** The level of the Products' names, one below the title above the grid. */
  heading?: "h2" | "h3";
};

export function ProductGrid({ products, heading: Heading = "h2" }: Props) {
  return (
    <ul className={styles.grid}>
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
