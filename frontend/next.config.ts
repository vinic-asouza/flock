import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  // Habilitar output standalone para Docker
  // Comentado para deploy sem Dockerfile no Railway
  // Descomente se for usar Dockerfile
  // output: 'standalone',
  // Rotas legadas: redirect permanente evita flash da URL antiga (DEV-162).
  async redirects() {
    return [
      { source: '/calendar', destination: '/', permanent: true },
      { source: '/groups', destination: '/ministries', permanent: true },
      { source: '/groups/:path*', destination: '/ministries/:path*', permanent: true },
      // Deep link legado de e-mails Stripe/assinatura (DEV-231 B4)
      { source: '/settings/subscription', destination: '/settings?tab=payment', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  disableLogger: true,
});
