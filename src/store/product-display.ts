/** How the lists of Products look in the storefront. What the Merchant didn't choose is up to the Theme. */
export type ProductDisplay = {
  /** The most Products in a row, on a screen wide enough for them. */
  productColumns: ProductColumns | null;
  productImageShape: ImageShape | null;
  productCorners: Corners | null;
};

export const productColumns = [2, 3, 4, 5, 6] as const;
export type ProductColumns = (typeof productColumns)[number];

export const imageShapes = ["square", "portrait", "landscape"] as const;
export type ImageShape = (typeof imageShapes)[number];
export const imageShapeLabels: Record<ImageShape, string> = {
  square: "ריבוע",
  portrait: "לגובה",
  landscape: "לרוחב",
};

export const corners = ["straight", "rounded"] as const;
export type Corners = (typeof corners)[number];
export const cornersLabels: Record<Corners, string> = { straight: "ישרות", rounded: "עגולות" };

export const themeProductDisplay: ProductDisplay = {
  productColumns: null,
  productImageShape: null,
  productCorners: null,
};

type Parsed = { input: ProductDisplay; invalid: (keyof ProductDisplay)[] };

/** Reads the choices as the form sends them: empty for the Theme's own. */
export function parseProductDisplay(values: Record<keyof ProductDisplay, string>): Parsed {
  const input = {
    productColumns: productColumns.find((count) => String(count) === values.productColumns) ?? null,
    productImageShape: imageShapes.find((shape) => shape === values.productImageShape) ?? null,
    productCorners: corners.find((kind) => kind === values.productCorners) ?? null,
  };
  const names = Object.keys(input) as (keyof ProductDisplay)[];
  return { input, invalid: names.filter((name) => values[name] && input[name] === null) };
}
