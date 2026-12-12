import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // The parent folder also has a lockfile, so set the root explicitly.
    root: __dirname,
  },
};

export default nextConfig;
