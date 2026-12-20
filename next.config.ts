import type { NextConfig } from 'next';
import path from 'path';

// Embedded in the bundle so an already open tab keeps identifying its own build.
const nextConfig: NextConfig = {
  env: {
    VLACKY_BUILT_AT: new Date().toISOString(),
    VLACKY_REVISION:
      (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA)?.slice(0, 7) ||
      (process.env.VERCEL_DEPLOYMENT_ID?.slice(-8) ?? 'lokální'),
    VLACKY_RELEASE_HOST: process.env.VERCEL_ENV === 'production' ? (process.env.VERCEL_URL ?? '') : '',
  },
  outputFileTracingIncludes: {
    '/api/mcp': ['./public/img/**/*'],
    '/api/integrations/v1/**': ['./public/img/**/*'],
  },
  serverExternalPackages: ['better-sqlite3'],
  turbopack: {
    root: path.resolve(import.meta.dirname),
  },
};

export default nextConfig;
