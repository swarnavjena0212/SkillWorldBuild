import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The prototype renders game screens from localStorage, so their server shell is a loading splash.
    // Only validate instant navigation for segments that explicitly opt in with `export const instant`.
    instantInsights: { validationLevel: "manual-warning" },
  },
  // The FastAPI backend (auth, profile, learning events, AI mentor) is served under the same origin,
  // so the httpOnly session cookie works and no API keys ever reach the browser.
  async rewrites() {
    const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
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
