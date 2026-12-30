import { buildSecurityHeaders } from "./security-headers.mjs";

const isDev = process.env.NODE_ENV !== "production";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    // Vercel/Next already emits immutable Cache-Control on hashed /_next/static
    // assets; adding a custom rule here triggers a Next build warning.
    return [{ source: "/:path*", headers: buildSecurityHeaders({ isDev }) }];
  },
};

export default nextConfig;
