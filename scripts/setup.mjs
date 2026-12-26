// Prepares a fresh copy of the project. Safe to run again: it never overwrites .env or data.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(`Node.js 22.12 or newer is needed. This is ${process.versions.node}. Get it from https://nodejs.org`);
  process.exit(1);
}

if (existsSync('.env')) {
  console.log('.env already exists, keeping it.');
} else {
  const text = readFileSync('.env.example', 'utf8').replace(/^APP_SECRET=$/m, `APP_SECRET=${randomBytes(32).toString('base64url')}`);
  writeFileSync('.env', text);
  console.log('Created .env with a private APP_SECRET.');
}
process.loadEnvFile('.env');
mkdirSync(process.env.DATA_DIR || './data', { recursive: true });

const prisma = 'node_modules/prisma/build/index.js';
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
run(prisma, 'generate');
run(prisma, 'migrate', 'deploy');
if (existsSync('prisma/seed.ts')) run('--conditions=react-server', '--import', 'tsx', 'prisma/seed.ts');

console.log('\nReady. Start with: npm run dev\nThen open http://localhost:3000');
