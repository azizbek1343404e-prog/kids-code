import 'server-only';
import { isHttps } from '@/config/env';
import { PRODUCT } from '@/config/product';
import type { User } from '@/generated/prisma/client';
import { randomToken, sha256 } from '@/lib/crypto';
import { db } from '@/lib/db';
import { DAY } from '@/lib/time';

const SESSION_DAYS = 30;

/** With https the __Host- prefix stops any subdomain from planting its own session cookie. */
export const sessionCookieName = (): string => (isHttps() ? `__Host-${PRODUCT.key}_session` : `${PRODUCT.key}_session`);

export type CookieToSet = {
  name: string;
  value: string;
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  maxAge: number;
};

const cookie = (value: string, maxAge: number): CookieToSet => ({
  name: sessionCookieName(),
  value,
  httpOnly: true,
  sameSite: 'lax',
  secure: isHttps(),
  path: '/',
  maxAge,
});

export async function createSession(userId: string): Promise<CookieToSet> {
  const token = randomToken();
  await db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  await db.session.create({
    data: { tokenHash: sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * DAY) },
  });
  return cookie(token, (SESSION_DAYS * DAY) / 1000);
}

export const emptySessionCookie = (): CookieToSet => cookie('', 0);

export type SessionUser = User & { sessionId: string };

/** Returns the signed-in user, or null for a missing, expired or blocked session. */
export async function readSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt <= new Date() || session.user.status !== 'active') return null;
  return { ...session.user, sessionId: session.id };
}
