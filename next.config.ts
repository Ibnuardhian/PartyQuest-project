import type { NextConfig } from "next";

// script-src and style-src need 'unsafe-inline': the App Router writes its RSC payload into
// inline <script>self.__next_f.push(...)</script> tags on every page (a different, unpredictable
// one per request, so neither a static hash nor a nonce without per-request middleware works),
// our own theme-init script is inline too, and games set inline style attributes (CSS custom
// properties per element) throughout their UI. script-src also needs 'unsafe-eval' outside
// production, for Next's HMR runtime.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  // Don't advertise the framework in responses (the `X-Powered-By: Next.js` header).
  poweredByHeader: false,
  // Dev only: let the HMR websocket connect when the app is opened as http://127.0.0.1:3000.
  allowedDevOrigins: ["127.0.0.1"],
  // Lucky 7 was at this address before it was renamed; old links, QR codes, and TV bookmarks still arrive.
  async redirects() {
    return [{ source: "/games/flip-7-vengeance/:path*", destination: "/games/lucky-7/:path*", permanent: true }];
  },
  async headers() {
    return [
      // Card art, sound effects, and fonts keep their names when replaced, so a day, not forever.
      ...["/cards/:path*", "/audio/:game/sfx/:path*", "/fonts/:path*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // camera=(self): the TV-link QR scanner (TvQrScanner) needs it. Everything else off.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
