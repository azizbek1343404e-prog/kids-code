import 'server-only';
import { env, isHttps } from '@/config/env';
import { sha256 } from '@/lib/crypto';
import { db } from '@/lib/db';
import { getMessages } from '@/lib/i18n';
import { candidates } from './resolve';
import { readContent } from './storage';

/**
 * Answers for the sites host. Nothing here knows who the visitor is: the host is different,
 * so the browser never sends the cookies of the platform.
 */

const escape = (text: string): string => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

function headersFor(contentType: string, cache: string): Record<string, string> {
  return {
    'content-type': contentType,
    'cache-control': cache,
    'x-content-type-options': 'nosniff',
    // Only our own preview window may put a site into a frame.
    'content-security-policy': `frame-ancestors ${env().APP_URL}`,
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'cross-origin-resource-policy': 'same-origin',
    // Keeps children out of search results and makes the host useless for link spam.
    'x-robots-tag': 'noindex, nofollow',
    ...(isHttps() && { 'strict-transport-security': 'max-age=31536000' }),
  };
}

function message(status: number, { title, text }: { title: string; text: string }): Response {
  const page = `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#080b10;color:#f3f7fb;font:1.05rem/1.55 system-ui,sans-serif}main{max-width:26rem;padding:2rem;text-align:center}h1{font-size:1.5rem;line-height:1.25}p{color:#b9c4d0}</style></head>
<body><main><h1>${escape(title)}</h1><p>${escape(text)}</p></main></body></html>`;
  return new Response(page, { status, headers: headersFor('text/html; charset=utf-8', 'no-store') });
}

/** Styles of the report link. "important" keeps the site's own CSS from changing or hiding it by accident. */
const REPORT_STYLE = Object.entries({
  all: 'initial', display: 'block', position: 'fixed', right: '8px', bottom: '8px', 'z-index': '2147483647', padding: '10px 14px', 'border-radius': '999px',
  background: '#0b0f16', border: '1px solid #5b6675', color: '#fff', font: '600 13px/1.2 system-ui,sans-serif', cursor: 'pointer',
}).map(([name, value]) => `${name}:${value}!important`).join(';');

/** Every public page can be reported. */
function reportLink(siteId: string): string {
  return `<a href="${env().APP_URL}/report?kind=site&amp;id=${siteId}" target="_blank" rel="noopener" style="${REPORT_STYLE}">${escape(getMessages().hosting.public.report)}</a>`;
}

function withReportLink(page: Buffer, siteId: string): Buffer {
  // latin1 keeps every byte as it is, whatever alphabet the page uses.
  const text = page.toString('latin1');
  const end = text.toLowerCase().lastIndexOf('</body>');
  const at = end === -1 ? text.length : end;
  return Buffer.concat([page.subarray(0, at), Buffer.from(reportLink(siteId)), page.subarray(at)]);
}

type Shown = { siteId: string; versionId: string; preview: boolean };

async function findSite(label: string): Promise<Shown | Response> {
  const t = getMessages().hosting.public;
  if (label.startsWith('p-')) {
    const version = await db.siteVersion.findUnique({
      where: { previewTokenHash: sha256(label.slice(2)) },
      select: { id: true, siteId: true, previewExpiresAt: true, site: { select: { project: { select: { user: { select: { status: true } } } } } } },
    });
    const valid = version && version.previewExpiresAt && version.previewExpiresAt > new Date() && version.site.project.user.status === 'active';
    return valid ? { siteId: version.siteId, versionId: version.id, preview: true } : message(410, t.previewOver);
  }
  const site = await db.site.findUnique({ where: { slug: label }, select: { id: true, status: true, liveVersionId: true, project: { select: { user: { select: { status: true } } } } } });
  if (site?.status === 'taken_down' || (site && site.project.user.status !== 'active')) return message(410, t.takenDown);
  if (!site?.liveVersionId || site.status !== 'live') return message(404, t.noSite);
  return { siteId: site.id, versionId: site.liveVersionId, preview: false };
}

export async function serveSite(label: string, pathname: string, headers: Headers): Promise<Response> {
  const t = getMessages().hosting.public;
  // A service worker would stay in the visitor's browser even after a site is taken down.
  if (headers.has('service-worker')) return message(403, t.noPage);
  const site = await findSite(label);
  if (site instanceof Response) return site;

  const wanted = candidates(pathname);
  const files = await db.siteFile.findMany({ where: { versionId: site.versionId, path: { in: [...wanted, '404.html'] } } });
  const path = wanted.find((option) => files.some((file) => file.path === option));
  if (path && !pathname.endsWith('/') && path === wanted[2]) {
    // Links inside a folder page are written as seen from the folder.
    return new Response(null, { status: 308, headers: { ...headersFor('text/plain', 'no-store'), location: `${pathname.replace(/^\/+/, '/')}/` } });
  }
  const file = files.find((item) => item.path === (path ?? '404.html'));
  if (!file) return message(404, t.noPage);

  const isPage = file.contentType.startsWith('text/html');
  const linked = isPage && !site.preview;
  const tag = `"${file.sha256.slice(0, 32)}${linked ? '-r' : ''}"`;
  const answer = headersFor(file.contentType, site.preview ? 'private, no-store' : 'public, no-cache');
  const status = path ? 200 : 404;
  if (!site.preview) {
    answer.etag = tag;
    if (status === 200 && headers.get('if-none-match')?.split(/\s*,\s*/).some((known) => known.replace(/^W\//, '') === tag)) return new Response(null, { status: 304, headers: answer });
  }
  const content = await readContent(file.sha256);
  return new Response(new Uint8Array(linked ? withReportLink(content, site.siteId) : content), { status, headers: answer });
}

export const sitesHostPage = (): Response => message(404, getMessages().hosting.public.noSite);
