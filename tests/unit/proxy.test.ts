import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { proxy } from '@/proxy';

const go = (host: string, path: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`http://${host}${path}`, { headers: { host, ...headers } }));
/** Where Next.js sends the request after the proxy. */
const target = (host: string, path: string, headers = {}): string | null => {
  const to = go(host, path, headers).headers.get('x-middleware-rewrite');
  return to && new URL(to).pathname;
};

describe('two hosts in one app', () => {
  it('answers only with user files on the sites host', () => {
    expect(target('ali.sites.localhost:3000', '/')).toBe('/hosted/ali');
    expect(target('sites.localhost:3000', '/')).toBe('/hosted/_');
    for (const path of ['/login', '/api/auth/login', '/dashboard', '/_next/static/chunks/main.js', '/hosted/boshqa', '/favicon.ico', '/admin']) {
      expect(target('ali.sites.localhost:3000', path), path).toBe(`/hosted/ali${path}`);
      expect(target('ALI.SITES.localhost:3000', path), path).toBe(`/hosted/ali${path}`);
    }
  });

  it('tells the site the real address, whatever the visitor claims', () => {
    const { headers } = go('ali.sites.localhost:3000', '/blog/', { 'x-kc-path': '/secret' });
    expect(headers.get('x-middleware-request-x-kc-path')).toBe('/blog/');
  });

  it('never serves user files on the platform host', () => {
    for (const path of ['/hosted', '/hosted/ali', '/hosted/ali/index.html']) expect(go('localhost:3000', path).status, path).toBe(404);
    expect(target('localhost:3000', '/login')).toBeNull();
    // Looks similar, is not the sites host.
    expect(target('evilsites.localhost:3000', '/')).toBeNull();
  });

  it('gives platform pages a strict policy with a fresh nonce', () => {
    const policies = [go('localhost:3000', '/'), go('localhost:3000', '/')].map((answer) => answer.headers.get('content-security-policy') ?? '');
    expect(policies[0]).toMatch(/script-src 'self' 'nonce-[\w+/=]+' 'strict-dynamic';/);
    expect(policies[0]).toContain("frame-ancestors 'none'");
    expect(policies[0]).toContain('frame-src http://*.sites.localhost:3000');
    expect(policies[0]).not.toBe(policies[1]);
  });
});
