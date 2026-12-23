import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD, PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import { releaseVersion } from './scripts/release-version';
import { buildGalleryImages } from './scripts/gallery-images';
import path from 'path';

// Embedded in the bundle so an already open tab keeps identifying its own build.
const nextConfig: NextConfig = {
  // Full prefetch is enabled only for the four main overview links.
  experimental: { staleTimes: { static: 3600, dynamic: 0 } },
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

export default async function config(phase: string): Promise<NextConfig> {
  if (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_DEVELOPMENT_SERVER) {
    const [version, imageVersions] = await Promise.all([releaseVersion(), buildGalleryImages()]);
    console.log('Vlacky ' + version);
    return {
      ...nextConfig,
      env: {
        ...nextConfig.env,
        VLACKY_VERSION: version,
        VLACKY_IMAGE_VERSIONS: JSON.stringify(imageVersions),
      },
    };
  }
  return nextConfig;
}
