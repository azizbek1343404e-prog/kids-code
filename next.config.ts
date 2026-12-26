import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // CLAUDE.md is the one guide for AI helpers in this repository.
  agentRules: false,
  // User sites need their own trailing slashes, so src/proxy.ts decides about them.
  skipTrailingSlashRedirect: true,
  serverExternalPackages: ['better-sqlite3', '@node-rs/argon2', 'pg'],
  // Example code is read from disk at request time by the Payment Lab.
  outputFileTracingIncludes: { '/projects/[id]/lab': ['./examples/**/*'] },
};

export default nextConfig;
