import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: path.join(__dirname),
  },
  images: {
    // Vercel Blob gives each store its own subdomain, so any of them will do:
    // making the store again doesn't break the photos.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  // Zoho writes to the address it was first given. If you change it there, this can go.
  rewrites: () => [{ source: "/api/razorpay/webhook", destination: "/api/payments/webhook" }],
  async headers() {
    return [
      // The folder has a number in it, which changes when the pictures do.
      { source: "/christmas/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      {
        source: "/:path*",
        headers: [
          // Google's sign-in window has to be able to talk to the page that
          // opened it, which the strictest setting forbids.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          // Nobody else's page can hold ours in a frame and trick people into clicking.
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
