/** @type {import('next').NextConfig} */

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    // CSP dipantau dulu (Report-Only) karena Next.js memakai inline scripts;
    // setelah laporan pelanggaran bersih, naikkan menjadi Content-Security-Policy (enforce)
    // dengan nilai yang sama. Proteksi clickjacking utama sudah aktif via X-Frame-Options di atas.
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/",
      "frame-src https://www.google.com/recaptcha/",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://www.blibli.com https://media.suara.com https://via.placeholder.com https://picsum.photos https://sb.pgrikabupatenjepara.com",
      "connect-src 'self' https://sb.pgrikabupatenjepara.com https://www.google.com/recaptcha/",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const noStore = [{ key: "Cache-Control", value: "private, no-store, max-age=0" }];

const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Halaman auth tidak boleh ter-cache CDN (sebelumnya s-maxage=31536000 di produksi)
      { source: "/sign-in", headers: noStore },
      { source: "/reset-password", headers: noStore },
      { source: "/reset-password/confirm", headers: noStore },
      { source: "/change-password", headers: noStore },
    ];
  },
  images: {
    unoptimized: true,
    domains: [
      "www.blibli.com",
      "media.suara.com",
      "via.placeholder.com",
      "picsum.photos",
      "sb.pgrikabupatenjepara.com",
    ],
  },
  reactStrictMode: false,
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.externals = {
        ...config.externals,
        "jspdf-autotable": "jspdf-autotable",
      };
    }
    return config;
  },
};

export default nextConfig;
