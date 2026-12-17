import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
  outputFileTracingIncludes: {
    "/files/[name]": ["./blender/**/*", "./workers/**/*"],
  },
};

export default nextConfig;
