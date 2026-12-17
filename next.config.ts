import type { NextConfig } from "next";

// Every page in this app sits behind a login and reads live data, so pages are
// rendered per request (Cache Components is left off on purpose).
const nextConfig: NextConfig = {
  experimental: {
    authInterrupts: true,
    // Question papers (up to 4 MB) are uploaded through a server action. Vercel
    // accepts request bodies up to 4.5 MB, so this stays just under that.
    serverActions: { bodySizeLimit: "4.4mb" },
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
