import 'server-only';
import { env } from '@/config/env';
import { AppError } from '@/lib/errors';

/**
 * Cross-site request protection for every write.
 * 1. The browser itself says where the request came from (Origin or Sec-Fetch-Site): it must be us.
 * 2. The custom header cannot be sent by a plain form on another site.
 * 3. Session cookies are SameSite=Lax on top of that.
 */
export function assertSameOrigin(headers: Headers): void {
  const origin = headers.get('origin');
  const host = headers.get('host');
  let sameSite: boolean;
  if (origin) {
    sameSite = origin === env().APP_URL || (origin !== 'null' && URL.canParse(origin) && new URL(origin).host === host);
  } else {
    sameSite = headers.get('sec-fetch-site') === 'same-origin';
  }
  if (!sameSite || headers.get('x-kc') !== '1') throw new AppError('BAD_ORIGIN');
}

/**
 * The visitor's network address for rate limits. Behind N proxies the N-th entry from the right is the
 * one our own infrastructure wrote; everything to the left can be invented by the visitor.
 */
export function clientAddress(headers: Headers): string {
  const chain = (headers.get('x-forwarded-for') ?? '').split(',').map((part) => part.trim()).filter(Boolean);
  const hops = Math.max(1, env().TRUSTED_PROXY_HOPS);
  return chain[Math.max(0, chain.length - hops)] ?? 'unknown';
}
