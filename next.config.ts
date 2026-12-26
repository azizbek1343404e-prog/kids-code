import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // CLAUDE.md is the one guide for AI helpers in this repository. Without this Next.js writes an AGENTS.md
  // and may stop a build to offer an upgrade. Updates are checked by hand instead, see HANDOVER.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // src/proxy.ts sees every request, so uploads have to fit here too: the largest ZIP an admin can allow, plus a little.
    proxyClientMaxBodySize: '21mb',
  },
  // User sites need their own trailing slashes, so src/proxy.ts decides about them.
  skipTrailingSlashRedirect: true,
  serverExternalPackages: ['better-sqlite3', '@node-rs/argon2', 'pg'],
  // Example code is read from disk at request time by the Payment Lab and by the site editor.
  outputFileTracingIncludes: {
    '/projects/[id]/lab': ['./examples/**/*'],
    '/api/projects/[id]/lab/example': ['./examples/**/*'],
    '/projects/[id]/site': ['./examples/uz/site/*'],
    '/api/projects/[id]/site/*': ['./examples/uz/site/*'],
  },
  // The database, uploaded sites and the console mailbox live in ./data. They must never travel inside a build.
  outputFileTracingExcludes: { '/*': ['./data/**/*'], 'next-server': ['./data/**/*'] },
};

export default nextConfig;
