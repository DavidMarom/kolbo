/** Check an id from an address before querying by it, because Postgres fails on a malformed uuid. */
export function isUuid(value: string): boolean {
  return /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}
