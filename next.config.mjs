/** @type {import('next').NextConfig} */
const edzulSite = (process.env.NEXT_PUBLIC_EDZUL_SITE_URL || "http://localhost:3001").replace(/\/$/, "")

const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    instrumentationHook: true,
  },
  async redirects() {
    return [
      { source: "/workshop", destination: `${edzulSite}/workshop`, permanent: false },
      { source: "/workshops", destination: `${edzulSite}/workshop`, permanent: false },
    ]
  },
  async rewrites() {
    return [{ source: "/school-os", destination: "/edzul.html" }]
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
    ]
  },
}

export default nextConfig
