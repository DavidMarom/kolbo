import Image from "next/image";
import Link from "next/link";
import { imageUrl } from "@/catalog/images";
import type { listProducts } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import { Price } from "./price";
import styles from "./products.module.css";

export function ProductGrid({ products }: { products: Awaited<ReturnType<typeof listProducts>> }) {
  return (
    <ul className={styles.grid}>
      {products.map(({ id, name, slug, variants }) => {
        const { variant, from, imageId } = summarizeVariants(variants);
        return (
          <li key={id} className={styles.card}>
            {imageId && (
              // No alt text, because the Product's name is right below.
              <div className={styles.image}>
                <Image src={imageUrl(imageId)} alt="" fill unoptimized />
              </div>
            )}
            <h2>
              <Link href={`/products/${slug}`}>{name}</Link>
            </h2>
            {variant && <Price variant={variant} from={from} />}
          </li>
        );
      })}
    </ul>
  );
}
