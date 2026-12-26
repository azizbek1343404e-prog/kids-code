// Gives an existing account the admin role: npm run make-admin -- somebody@example.com
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

async function main(): Promise<void> {
  const email = (process.argv[2] ?? '').trim().toLowerCase();
  if (!email) throw new Error('Write the email of an existing account: npm run make-admin -- somebody@example.com');
  // Imported here because the database module reads its settings while loading.
  const { db } = await import('@/lib/db');
  const { audit } = await import('@/lib/audit');
  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new Error('There is no account with this email. Sign up on the site first.');
  await db.user.update({ where: { id: user.id }, data: { role: 'admin' } });
  await audit(null, 'admin.granted', { type: 'user', id: user.id });
  await db.$disconnect();
  console.log(`${user.nickname} is an admin now. Open /admin.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
