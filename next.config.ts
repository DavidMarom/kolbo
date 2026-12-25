import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Docker image runs the self-contained server this produces.
  output: "standalone",
};

export default nextConfig;
