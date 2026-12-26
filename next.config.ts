import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Docker image runs the self-contained server this produces. Vercel makes its own.
  output: process.env.VERCEL ? undefined : "standalone",
  experimental: {
    // Leaves room for an image of MAX_IMAGE_BYTES (src/catalog/image-input.ts) and the form around it.
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
