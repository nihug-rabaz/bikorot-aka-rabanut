import withPWA from "@ducanh2912/next-pwa"

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  webpack: (config) => {
    return config
  },
}

const isAuthPath = (url) => url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth")

const runtimeCaching = [
  {
    // Never cache auth flows / API responses (OAuth callbacks, sessions, sign-in errors)
    handler: "NetworkOnly",
    urlPattern: ({ url }) => isAuthPath(url),
  },
  {
    handler: "StaleWhileRevalidate",
    urlPattern: ({ request }) =>
      request.destination === "document" ||
      request.destination === "script" ||
      request.destination === "style",
    options: {
      cacheName: "pages-and-assets",
    },
  },
  {
    handler: "StaleWhileRevalidate",
    urlPattern: ({ url }) => url.pathname.startsWith("/audit") || url.pathname.startsWith("/audits"),
    options: {
      cacheName: "audit-routes",
    },
  },
]

export default withPWA({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  skipWaiting: true,
  workboxOptions: {
    clientsClaim: true,
    skipWaiting: true,
    runtimeCaching,
  },
})(nextConfig)