import 'server-only';
import { keyedHash } from '@/lib/crypto';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { MINUTE } from '@/lib/time';

/**
 * Fixed-window counter in the database, so it works with several app instances and survives restarts.
 * `subject` may be an address or an email; only its keyed hash is stored.
 */
export async function limit(name: string, subject: string, max: number, windowMs: number): Promise<void> {
  const key = `${name}:${keyedHash(subject).slice(0, 32)}`;
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  let row = await db.rateLimit.upsert({
    where: { key },
    create: { key, count: 1, resetAt },
    update: { count: { increment: 1 } },
  });
  if (row.resetAt <= now) {
    // The window is over. Only one request wins the reset, the rest count on top of it.
    const won = await db.rateLimit.updateMany({ where: { key, resetAt: row.resetAt }, data: { count: 1, resetAt } });
    row = won.count > 0 ? { key, count: 1, resetAt } : await db.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
  }
  if (Math.random() < 0.01) await db.rateLimit.deleteMany({ where: { resetAt: { lt: now } } });
  if (row.count > max) {
    const minutes = Math.max(1, Math.ceil((row.resetAt.getTime() - now.getTime()) / MINUTE));
    throw new AppError('RATE_LIMITED', { values: { minutes } });
  }
}

/** A successful login clears the counter for that account. */
export async function clearLimit(name: string, subject: string): Promise<void> {
  await db.rateLimit.deleteMany({ where: { key: `${name}:${keyedHash(subject).slice(0, 32)}` } });
}
