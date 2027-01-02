import packageJson from "../../package.json";

/** Where Releases come from. A fork that makes its own Releases changes this. */
export const UPSTREAM = "DavidMarom/kolbo";

/** The version of Kolbo that is running. */
export const VERSION: string = packageJson.version;

const PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

export const isVersion = (text: string) => PATTERN.test(text);

/** Whether `a` came out after `b`. Both are like 1.2.3. */
export function isNewer(a: string, b: string): boolean {
  const [left, right] = [a, b].map((version) => PATTERN.exec(version)?.slice(1).map(Number));
  if (!left || !right) return false;
  const different = left.findIndex((number, index) => number !== right[index]);
  return different >= 0 && left[different]! > right[different]!;
}
