import type { NextConfig } from "next";

// Every page in this app sits behind a login and reads live data, so pages are
// rendered per request (Cache Components is left off on purpose).
const nextConfig: NextConfig = {
  experimental: {
    authInterrupts: true,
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
