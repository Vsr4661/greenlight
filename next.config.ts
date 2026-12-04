import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // guides are read from disk at request time; make sure they ship with the server bundle
  outputFileTracingIncludes: { "/**": ["./data/guides/**/*.json", "./data/verification.json"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
