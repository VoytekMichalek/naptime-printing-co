import type { NextConfig } from "next";
const dev = process.env.NODE_ENV !== "production";
const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
  transpilePackages: ["@naptime/shared"],
  experimental: { proxyClientMaxBodySize: "260mb", proxyTimeout: 300000 },
  async rewrites() {
    return dev
      ? [
          {
            source: "/api/:path*",
            destination:
              (process.env.INTERNAL_API_URL ?? "http://127.0.0.1:4017") +
              "/api/:path*",
          },
          {
            source: "/admin",
            destination:
              (process.env.ADMIN_DEV_URL ?? "http://127.0.0.1:5177") +
              "/admin/",
          },
          {
            source: "/admin/:path*",
            destination:
              (process.env.ADMIN_DEV_URL ?? "http://127.0.0.1:5177") +
              "/admin/:path*",
          },
        ]
      : [];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;
