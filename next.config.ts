import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // The local practice database is only used on your own computer, so it is kept out of the deployed site.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingExcludes: { "/*": ["node_modules/@electric-sql/**"] },
  // Certificates and study guides are drawn with these.
  outputFileTracingIncludes: { "/verify/**": ["assets/fonts/*"], "/api/guides/**": ["assets/fonts/*"] },
  // The joining form from community.mortaltechschool.in, kept as it was.
  rewrites: async () => [{ source: "/community", destination: "/community.html" }],
  redirects: async () => [
    { source: "/my-courses", destination: "/dashboard", permanent: true },
    { source: "/courses", destination: "/#courses", permanent: false },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }, // Razorpay opens bank pages in a pop-up
      ],
    },
    // Pages get a stricter policy from proxy.ts. Nothing under /api should ever run as a page.
    { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" }] },
  ],
};

export default config;
