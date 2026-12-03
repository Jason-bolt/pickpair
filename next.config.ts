import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // e2e runs its own dev server alongside `npm run dev`, so it needs its own build dir.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // cacheComponents is off: nearly every page reads the session, so it is dynamic anyway (see DECISIONS.md).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/r/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
