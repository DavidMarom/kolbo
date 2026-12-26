import styles from "./admin.module.css";
import logo from "./kolbo-logo.svg";

/** The logo of Kolbo itself. The Store's own logo, which the Merchant uploads, is in the storefront. */
export function KolboLogo({ large = false }: { large?: boolean }) {
  return (
    // next/image does nothing for an SVG.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logo.src}
      width={logo.width}
      height={logo.height}
      alt="כלבו"
      className={large ? styles.logoLarge : styles.logo}
    />
  );
}
