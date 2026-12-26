import { NextResponse, type NextRequest } from 'next/server';
import { env, isHttps } from '@/config/env';

/**
 * Runs before every request. Two jobs:
 * 1. The sites host only ever serves files uploaded by users, and the platform host never does.
 * 2. Platform pages get a strict content security policy with a fresh nonce.
 */
export function proxy(req: NextRequest): NextResponse {
  const { SITES_HOST, APP_ENV } = env();
  const host = (req.headers.get('host') ?? '').toLowerCase();
  const { pathname } = req.nextUrl;

  if (host === SITES_HOST || host.endsWith(`.${SITES_HOST}`)) {
    const label = host === SITES_HOST ? '_' : host.slice(0, -SITES_HOST.length - 1);
    const target = req.nextUrl.clone();
    target.pathname = `/hosted/${encodeURIComponent(label)}${pathname}`;
    const headers = new Headers(req.headers);
    headers.set('x-kc-path', pathname);
    return NextResponse.rewrite(target, { request: { headers } });
  }
  if (pathname === '/hosted' || pathname.startsWith('/hosted/')) return new NextResponse(null, { status: 404 });
  if (pathname.startsWith('/_next/')) return NextResponse.next();
  // Platform addresses have no trailing slash.
  if (pathname.length > 1 && pathname.endsWith('/')) {
    const target = req.nextUrl.clone();
    target.pathname = pathname.replace(/\/+$/, '') || '/';
    return NextResponse.redirect(target, 308);
  }

  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64');
  const dev = APP_ENV === 'development';
  const scheme = isHttps() ? 'https' : 'http';
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    `frame-src ${scheme}://*.${SITES_HOST}`,
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isHttps() ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  headers.set('x-kc-path', pathname + req.nextUrl.search);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('x-frame-options', 'DENY');
  // Links in emails carry secrets, so the full address never leaves our own site.
  response.headers.set('referrer-policy', 'same-origin');
  response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  response.headers.set('cross-origin-opener-policy', 'same-origin');
  if (isHttps()) response.headers.set('strict-transport-security', 'max-age=31536000');
  return response;
}
