// Starts the app the way production does, with an empty database. Used by playwright.config.ts.
// E2E_SKIP_BUILD=1 reuses the last "npm run build".
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';

const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });

rmSync('data/e2e', { recursive: true, force: true });
mkdirSync('data/e2e', { recursive: true });
run('node_modules/prisma/build/index.js', 'migrate', 'deploy');
if (existsSync('prisma/seed.ts')) run('--conditions=react-server', '--import', 'tsx', 'prisma/seed.ts');
if (!process.env.E2E_SKIP_BUILD) run('node_modules/next/dist/bin/next', 'build');

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', process.env.PORT], { stdio: 'inherit' });
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.kill(signal));
server.on('exit', (code) => process.exit(code ?? 0));
