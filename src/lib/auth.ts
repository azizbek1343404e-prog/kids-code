import 'server-only';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { readSession, sessionCookieName, type SessionUser } from '@/lib/session';

/** The signed-in user inside pages and layouts. Asked once per request. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  return readSession(jar.get(sessionCookieName())?.value);
});

/** Pages for members: sends guests to the login page and brings them back afterwards. */
export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (user) return user;
  const path = (await headers()).get('x-kc-path') ?? '/dashboard';
  redirect(`/login?next=${encodeURIComponent(path)}`);
}

/** Admin pages do not exist for anybody else. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user || user.role !== 'admin') notFound();
  return user;
}

/** Only local paths may follow a login, otherwise a link could send people to a foreign site. */
export function safeNext(value: string | string[] | undefined): string {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /[\u0000-\u001f]/.test(path)) return '/dashboard';
  return path;
}
