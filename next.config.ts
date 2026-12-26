import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // CLAUDE.md is the one guide for AI helpers in this repository. Without this Next.js writes an AGENTS.md
  // and may stop a build to offer an upgrade. Updates are checked by hand instead, see HANDOVER.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // User sites need their own trailing slashes, so src/proxy.ts decides about them.
  skipTrailingSlashRedirect: true,
  serverExternalPackages: ['better-sqlite3', '@node-rs/argon2', 'pg'],
  // Example code is read from disk at request time by the Payment Lab.
  outputFileTracingIncludes: { '/projects/[id]/lab': ['./examples/**/*'], '/api/projects/[id]/lab/example': ['./examples/**/*'] },
};

export default nextConfig;
