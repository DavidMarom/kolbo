/** Next.js calls this once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { welcomeFirstMerchant } = await import("@/auth/sign-in");
  try {
    await welcomeFirstMerchant();
  } catch (error) {
    // The Store still has to start. The Merchant can ask for a link at /admin/sign-in.
    console.error("Could not send the first Merchant a sign-in link:", error);
  }
}
