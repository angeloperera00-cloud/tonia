import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // react-pdf renders on the server inside route handlers.
  serverExternalPackages: ["@react-pdf/renderer"],
  // Fonts and bundled images are read from disk when generating PDFs.
  outputFileTracingIncludes: {
    "/api/export/**": ["./src/lib/pdf/fonts/**", "./public/exercises/**", "./public/foods/**"],
  },
  poweredByHeader: false,
  // Private app: no embedding in other sites, no referrer leaks.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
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
