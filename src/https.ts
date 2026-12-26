/**
 * Whether the Store is served over HTTPS, so that its cookies are sent only that way. Vercel always
 * serves over HTTPS and sets VERCEL. Anywhere else, APP_URL says so.
 */
export const isHttps = () =>
  !!process.env.VERCEL || (process.env.APP_URL?.startsWith("https://") ?? false);
