import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Docker image runs the self-contained server this produces. Vercel makes its own.
  output: process.env.VERCEL ? undefined : "standalone",
  // Restoring a Backup runs the migrations again (ADR-0006), and nothing imports them.
  // Turbopack matches against "/admin/(panel)/backup" and not "/admin/backup", unlike what the docs say.
  outputFileTracingIncludes: { "/admin/**": ["./drizzle/**/*"] },
  experimental: {
    // Leaves room for two images of MAX_IMAGE_BYTES (src/catalog/image-input.ts), which the settings
    // can have, and the form around them.
    serverActions: { bodySizeLimit: "9mb" },
  },
};

export default nextConfig;
