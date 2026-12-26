import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { PATCH as setStatus } from '@/app/api/admin/sites/[id]/route';
import { POST as adminPreview } from '@/app/api/admin/sites/[id]/preview/route';
import { POST as saveCode } from '@/app/api/projects/[id]/site/code/route';
import { GET as download } from '@/app/api/projects/[id]/site/download/route';
import { POST as addPicture } from '@/app/api/projects/[id]/site/picture/route';
import { POST as preview } from '@/app/api/projects/[id]/site/preview/route';
import { POST as publish } from '@/app/api/projects/[id]/site/publish/route';
import { DELETE as deleteSite } from '@/app/api/projects/[id]/site/route';
import { POST as unpublish } from '@/app/api/projects/[id]/site/unpublish/route';
import { POST as upload } from '@/app/api/projects/[id]/site/upload/route';
import { deleteAccount } from '@/features/account/service';
import { editorFiles } from '@/features/hosting/drafts';
import { inspect } from '@/features/hosting/inspect';
import { serveSite } from '@/features/hosting/serve';
import { slugFrom, slugProblem } from '@/features/hosting/slug';
import { readZip } from '@/features/hosting/zip';
import { deleteProject } from '@/features/projects/service';
import { sha256 } from '@/lib/crypto';
import { db } from '@/lib/db';
import { setLimit } from '@/lib/limits';
import { call, makeProject, makeUser, type Answer } from '../helpers/app';
import { phonePhoto, PLACE, PNG } from '../helpers/pictures';
import { makeZip, type ZipEntry } from '../helpers/zip';

type Owner = Awaited<ReturnType<typeof makeUser>> & { projectId: string };

async function owner(age = 18): Promise<Owner> {
  const person = await makeUser({ age });
  return { ...person, projectId: await makeProject(person.user.id) };
}

let slugNumber = 0;
const newSlug = (): string => `sayt-${(slugNumber += 1)}`;

const page = (text: string): ZipEntry[] => [{ name: 'index.html', data: `<!doctype html><html><body><h1>${text}</h1></body></html>` }];
const uploadZip = (who: Owner, entries: ZipEntry[]): Promise<Answer> =>
  call(upload, { cookie: who.cookie, params: { id: who.projectId }, rawBody: new Uint8Array(makeZip(entries)), headers: { 'content-type': 'application/zip' } });
const code = (who: Owner, files: Record<string, string>, remove: string[] = []): Promise<Answer> =>
  call(saveCode, { cookie: who.cookie, params: { id: who.projectId }, body: { files: Object.entries(files).map(([path, text]) => ({ path, text })), remove } });
const versions = (who: Owner) => db.siteVersion.findMany({ where: { site: { projectId: who.projectId } }, orderBy: { number: 'asc' }, include: { files: { orderBy: { path: 'asc' } } } });
const newest = async (who: Owner): Promise<string> => (await versions(who)).at(-1)?.id ?? '';
const publishVersion = async (who: Owner, versionId: string, slug?: string): Promise<Answer> => call(publish, { cookie: who.cookie, params: { id: who.projectId }, body: { versionId, slug } });
const open = (label: string, path = '/', headers: Record<string, string> = {}): Promise<Response> => serveSite(label, path, new Headers(headers));

async function publishPage(who: Owner, text: string, slug?: string): Promise<string> {
  await uploadZip(who, page(text));
  const id = await newest(who);
  expect((await publishVersion(who, id, slug)).status).toBe(200);
  return id;
}

const storage = join(process.env.DATA_DIR ?? '', 'sites');
const onDisk = (content: string | Buffer): boolean => existsSync(join(storage, sha256(content).slice(0, 2), sha256(content)));
const diskFiles = (): string[] => (existsSync(storage) ? readdirSync(storage, { recursive: true, withFileTypes: true }).filter((item) => item.isFile()).map((item) => item.name).sort() : []);

/** The disk holds exactly the contents that the database knows. */
async function expectCleanDisk(): Promise<void> {
  const known = await db.siteFile.findMany({ distinct: ['sha256'], select: { sha256: true } });
  expect(diskFiles()).toEqual(known.map((file) => file.sha256).sort());
}

describe('from a ZIP to a public address', () => {
  it('uploads, previews, publishes and serves', async () => {
    const who = await owner();
    const slug = newSlug();
    const answer = await uploadZip(who, [...page('Salom'), { name: 'rasm/a.png', data: PNG }, { name: 'server.py', data: 'print(1)' }]);
    expect(answer.data).toEqual({ files: 2, skipped: ['server.py'] });

    const [version] = await versions(who);
    expect(version).toMatchObject({ number: 1, source: 'zip', fileCount: 2, publishedAt: null });
    expect((await open(slug)).status).toBe(404);

    const { data } = await call(preview, { cookie: who.cookie, params: { id: who.projectId }, body: { versionId: version?.id } });
    const label = /^http:\/\/(p-[0-9a-f]{40})\.sites\.localhost:3000\/$/.exec(data.url)?.[1] ?? '';
    const shown = await open(label);
    expect(await shown.text()).toContain('<h1>Salom</h1>');
    expect(shown.headers.get('cache-control')).toBe('private, no-store');
    // Only the hash of the secret address is stored.
    expect(JSON.stringify(await versions(who))).not.toContain(label.slice(2));

    expect((await publishVersion(who, version?.id ?? '', slug)).data).toEqual({ url: `http://${slug}.sites.localhost:3000` });
    const live = await open(slug);
    const text = await live.text();
    expect(live.status).toBe(200);
    expect(text).toContain('<h1>Salom</h1>');
    expect(text).toMatch(/\/report\?kind=site&amp;id=\w+[^>]+>Shikoyat<\/a><\/body>/);
    expect((await open(slug, '/rasm/a.png')).headers.get('content-type')).toBe('image/png');
  });

  it('sends headers that keep visitors and children safe', async () => {
    const who = await owner();
    const slug = newSlug();
    await publishPage(who, 'Himoya', slug);
    const { headers } = await open(slug);
    expect(Object.fromEntries(headers)).toMatchObject({
      'x-content-type-options': 'nosniff',
      'content-security-policy': 'frame-ancestors http://localhost:3000',
      'x-robots-tag': 'noindex, nofollow',
      'cross-origin-resource-policy': 'same-origin',
      'content-type': 'text/html; charset=utf-8',
    });
    expect(headers.get('permissions-policy')).toContain('camera=()');
    expect(headers.has('set-cookie')).toBe(false);
    const again = await open(slug, '/', { 'if-none-match': `W/${headers.get('etag')}` });
    expect([again.status, await again.text()]).toEqual([304, '']);
    // A script that stays in the browser would survive a takedown.
    expect((await open(slug, '/sw.js', { 'service-worker': 'script' })).status).toBe(403);
  });

  it('finds pages the way people write links', async () => {
    const who = await owner();
    const slug = newSlug();
    await uploadZip(who, [...page('Bosh'), { name: 'haqimda.html', data: 'Men' }, { name: 'blog/index.html', data: 'Blog' }, { name: 'ўйин.html', data: 'Oyin' }, { name: 'evil.com/index.html', data: 'x' }]);
    await publishVersion(who, await newest(who), slug);
    expect(await (await open(slug, '/haqimda')).text()).toMatch(/^Men/);
    expect(await (await open(slug, `/${encodeURIComponent('ўйин.html')}`)).text()).toMatch(/^Oyin/);
    expect(await (await open(slug, '/blog/')).text()).toMatch(/^Blog/);
    const folder = await open(slug, '/blog');
    expect([folder.status, folder.headers.get('location')]).toEqual([308, '/blog/']);
    // Never sends a visitor to another host.
    expect((await open(slug, '//evil.com')).headers.get('location')).not.toMatch(/^\/\//);
    for (const path of ['/yoq', '/haqimda/', '/../secret', '/%2e%2e/%2e%2e/etc/passwd', '/%', '/%00', '/Haqimda.html']) expect((await open(slug, path)).status, path).toBe(404);
  });

  it("shows the site's own page for a wrong address", async () => {
    const who = await owner();
    const slug = newSlug();
    await uploadZip(who, [...page('Bosh'), { name: '404.html', data: 'Adashding' }]);
    await publishVersion(who, await newest(who), slug);
    const answer = await open(slug, '/yoq');
    expect([answer.status, await answer.text()]).toEqual([404, expect.stringMatching(/^Adashding/)]);
  });
});

describe('versions', () => {
  it('keeps the site online while a new draft is prepared, then replaces it and can go back', async () => {
    const who = await owner();
    const slug = newSlug();
    const first = await publishPage(who, 'Birinchi', slug);
    await uploadZip(who, page('Ikkinchi'));
    expect(await (await open(slug)).text()).toContain('Birinchi');
    const second = await newest(who);
    await publishVersion(who, second);
    expect(await (await open(slug)).text()).toContain('Ikkinchi');

    expect((await publishVersion(who, first)).status).toBe(200);
    expect(await (await open(slug)).text()).toContain('Birinchi');
    // The editor continues from what is online now, not from the version the person has left.
    expect((await editorFiles(who.projectId)).files[0]?.text).toContain('Birinchi');
    await code(who, { 'style.css': 'body{}' });
    const draft = (await versions(who)).at(-1);
    expect(draft).toMatchObject({ number: 3, source: 'code', publishedAt: null });
    expect(draft?.files.map((file) => file.path)).toEqual(['index.html', 'style.css']);
  });

  it('has one draft at a time and cleans up behind it', async () => {
    const who = await owner();
    await uploadZip(who, page('Qoralama 1'));
    const old = (await versions(who))[0]?.files[0]?.sha256 ?? 'x';
    expect(diskFiles()).toContain(old);
    await uploadZip(who, page('Qoralama 2'));
    expect(await versions(who)).toHaveLength(1);
    expect(diskFiles()).not.toContain(old);
    await expectCleanDisk();
  });

  it('removes the oldest versions, never the one that is online', async () => {
    const who = await owner();
    const slug = newSlug();
    const first = await publishPage(who, 'v1', slug);
    for (const text of ['v2', 'v3', 'v4', 'v5']) await publishPage(who, text);
    await publishVersion(who, first);
    await publishPage(who, 'v6');
    expect((await versions(who)).map((version) => version.number)).toEqual([2, 3, 4, 5, 6]);
    await publishVersion(who, (await versions(who))[0]?.id ?? '');
    await uploadZip(who, page('v7'));
    expect((await versions(who)).map((version) => version.number)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(await (await open(slug)).text()).toContain('v2');
    await expectCleanDisk();
  });

  it('gives a version back as a ZIP that can be uploaded again', async () => {
    const who = await owner();
    await uploadZip(who, [...page('Nusxa'), { name: 'rasm/ўйин.png', data: PNG }]);
    const answer = await call(download, { method: 'GET', cookie: who.cookie, params: { id: who.projectId }, path: `/x?version=${await newest(who)}` });
    expect(answer.response.headers.get('content-type')).toBe('application/zip');
    const { files } = await readZip(Buffer.from(await answer.response.arrayBuffer()), { zipMb: 1, unpackedMb: 1, fileMb: 1, files: 10 });
    expect(files.map((file) => [file.path, file.contentType])).toEqual([['index.html', 'text/html; charset=utf-8'], ['rasm/ўйин.png', 'image/png']]);
    expect(files[1]?.data.equals(PNG)).toBe(true);
  });
});

describe('writing code on a phone', () => {
  it('starts with a page that works and saves changes', async () => {
    const who = await owner(13);
    const { files } = await editorFiles(who.projectId);
    expect(files.map((file) => file.path)).toEqual(['index.html', 'style.css', 'script.js']);
    expect(inspect(files, files.map((file) => file.path))).toEqual({ missing: [], warnings: [] });
    const answer = await code(who, { 'index.html': '<h1>Oʻzim yozdim 🎉</h1>' });
    expect(answer.data.url).toMatch(/^http:\/\/p-/);
    expect((await versions(who))[0]?.files.map((file) => file.path)).toEqual(['index.html', 'script.js', 'style.css']);
    expect((await editorFiles(who.projectId)).files[0]?.text).toBe('<h1>Oʻzim yozdim 🎉</h1>');
    await code(who, { 'haqimda.html': 'Men' }, ['script.js']);
    expect((await versions(who))[0]?.files.map((file) => file.path)).toEqual(['haqimda.html', 'index.html', 'style.css']);
  });

  it('refuses names and content that a site cannot have', async () => {
    const who = await owner();
    const refused = async (files: Record<string, string>, remove: string[] = []): Promise<string | undefined> => (await code(who, files, remove)).error?.code;
    expect(await refused({ '../index.html': 'x' })).toBe('FILE_TYPE');
    expect(await refused({ '.env': 'x' })).toBe('FILE_TYPE');
    expect(await refused({ 'bot.py': 'x' })).toBe('FILE_TYPE');
    expect(await refused({ 'a.js': 'a\0b' })).toBe('FILE_CONTENT');
    expect(await refused({}, ['index.html'])).toBe('NO_INDEX');
    expect((await code(who, { 'a.js': 'x'.repeat(200_001) })).error?.fields).toEqual({ files: expect.any(String) });
    // Nothing of that was stored.
    expect(await versions(who)).toEqual([]);
    expect(await db.site.count({ where: { projectId: who.projectId } })).toBe(0);
    await expectCleanDisk();
  });

  it('adds a picture without the place where it was taken', async () => {
    const who = await owner();
    const send = (name: string, data: Buffer): Promise<Answer> =>
      call(addPicture, { cookie: who.cookie, params: { id: who.projectId }, path: `/x?name=${encodeURIComponent(name)}`, rawBody: new Uint8Array(data), headers: { 'content-type': 'image/jpeg' } });
    expect((await send("Mening Rasmim (1).jpg", phonePhoto())).data).toMatchObject({ path: 'mening-rasmim-1.jpg' });
    // The same picture again is the same file, another one with this name gets a new name.
    expect((await send("Mening Rasmim (1).jpg", phonePhoto())).data).toMatchObject({ path: 'mening-rasmim-1.jpg' });
    expect((await send('mening-rasmim-1.png', PNG)).data).toMatchObject({ path: 'mening-rasmim-1.png' });
    expect((await send('mening rasmim 1.jpg', PNG)).data).toMatchObject({ path: 'mening-rasmim-1.png' });
    expect((await send('фото.png', PNG)).data).toMatchObject({ path: 'rasm.png' });
    const file = (await versions(who))[0]?.files.find(({ path }) => path === 'mening-rasmim-1.jpg');
    expect(file?.contentType).toBe('image/jpeg');
    const url = (await call(preview, { cookie: who.cookie, params: { id: who.projectId }, body: { versionId: await newest(who) } })).data.url as string;
    const stored = Buffer.from(await (await open(new URL(url).hostname.split('.')[0] ?? '', '/mening-rasmim-1.jpg')).arrayBuffer());
    expect(stored.length).toBeGreaterThan(100);
    expect(stored.includes(PLACE)).toBe(false);
    expect((await send('hujjat.pdf', PNG)).error?.code).toBe('FILE_TYPE');
    expect((await send('soxta.png', Buffer.from('<script>')))?.error?.code).toBe('FILE_CONTENT');
  });
});

describe('limits', () => {
  it('stops archives that are too large, before and after unpacking', async () => {
    const who = await owner();
    const admin = await makeUser({ role: 'admin' });
    await setLimit('zipMb', 1);
    const large = await call(upload, { cookie: who.cookie, params: { id: who.projectId }, rawBody: new Uint8Array(1024 * 1024 + 1) });
    expect([large.status, large.error?.code]).toEqual([413, 'ZIP_TOO_BIG']);
    // Without a length in the header the size is counted while reading.
    const chunk = new Uint8Array(300_000);
    let left = 5;
    const stream = new ReadableStream({ pull: (controller) => (left-- > 0 ? controller.enqueue(chunk) : controller.close()) });
    const request = new Request('http://localhost:3000/x', { method: 'POST', body: stream, duplex: 'half', headers: { cookie: who.cookie, origin: 'http://localhost:3000', host: 'localhost:3000', 'x-kc': '1' } } as RequestInit);
    const { NextRequest } = await import('next/server');
    expect((await upload(new NextRequest(request), { params: Promise.resolve({ id: who.projectId }) })).status).toBe(413);
    await setLimit('zipMb', 10);

    await setLimit('filesPerSite', 10);
    const many = Object.fromEntries(Array.from({ length: 8 }, (_, number) => [`f${number}.js`, 'x']));
    expect((await code(who, many)).error?.code).toBe('ZIP_TOO_MANY');
    await setLimit('filesPerSite', 200);
    expect(admin.user.role).toBe('admin');
  });

  it('allows a limited number of sites for one person', async () => {
    const who = await owner();
    await setLimit('sitesPerUser', 1);
    expect((await uploadZip(who, page('1'))).status).toBe(200);
    const second = { ...who, projectId: await makeProject(who.user.id) };
    const answer = await uploadZip(second, page('2'));
    expect([answer.status, answer.error?.code]).toEqual([409, 'SITE_LIMIT']);
    expect(answer.error?.message).toContain('1 ta sayt');
    await expectCleanDisk();
    await setLimit('sitesPerUser', 3);
  });
});

describe('addresses', () => {
  it('accepts simple names and refuses confusing ones', () => {
    for (const slug of ['kitob-dokoni', 'ali2', 'a1b', 'mening-saytim-2027', 'click-oyini'.replace('click', 'klik'), 'a'.repeat(30)]) expect(slugProblem(slug), slug).toBeNull();
    for (const slug of ['', 'ab', '-ali', 'ali-', 'a--li', 'Ali', "ko'k", 'ali.uz', 'ali_uz', 'a'.repeat(31), 'салом', 'a b c', 'xn--80ak6aa92e']) expect(slugProblem(slug), slug).toBe('SLUG_FORMAT');
    for (const slug of ['admin', 'www', 'p-123', 'payme', 'payme-uz', 'pay-me', 'my-telegram', 'click', 'click-uz', 'uzcard-bonus', 'kids-code', 'bank-24', 'free-robux']) expect(slugProblem(slug), slug).toBe('SLUG_RESERVED');
  });

  it('suggests an address from the name of the project', () => {
    expect(slugFrom("Kitob do'koni")).toBe('kitob-dokoni');
    expect(slugFrom('  Oʻyin!!! 2 ')).toBe('oyin-2');
    for (const name of ['Игра', 'Payme bot', '!!', 'ab']) expect(slugFrom(name)).toBe('mening-saytim');
    expect(slugProblem(slugFrom('Juda ham uzun nomli loyiha bu yerda turibdi'))).toBeNull();
  });

  it('belong to one site, and can be changed', async () => {
    const [first, second] = [await owner(), await owner()];
    const slug = newSlug();
    const id = await publishPage(first, 'Birinchi', slug);
    await uploadZip(second, page('Ikkinchi'));
    const taken = await publishVersion(second, await newest(second), slug);
    expect([taken.status, taken.error?.fields]).toEqual([422, { slug: 'Bu manzil band. Boshqasini tanla.' }]);
    expect((await db.site.findUnique({ where: { projectId: second.projectId } }))?.status).toBe('draft');
    expect((await publishVersion(second, await newest(second))).error?.fields).toHaveProperty('slug');

    const other = newSlug();
    await publishVersion(first, id, other);
    expect((await open(slug)).status).toBe(404);
    expect((await open(other)).status).toBe(200);
    expect((await publishVersion(second, await newest(second), slug)).status).toBe(200);
  });
});

describe('who may do what', () => {
  it("hides other people's sites completely", async () => {
    const [who, stranger] = [await owner(), await owner()];
    const versionId = await publishPage(who, 'Meniki', newSlug());
    const attack: Owner = { ...stranger, projectId: who.projectId };
    expect((await uploadZip(attack, page('x'))).status).toBe(404);
    expect((await code(attack, { 'index.html': 'x' })).status).toBe(404);
    const route = { cookie: stranger.cookie, params: { id: who.projectId } };
    for (const [handler, body] of [[preview, { versionId }], [publish, { versionId, slug: newSlug() }], [unpublish, undefined]] as const) expect((await call(handler, { ...route, body })).status).toBe(404);
    expect((await call(deleteSite, { ...route, method: 'DELETE' })).status).toBe(404);
    expect((await call(download, { ...route, method: 'GET', path: `/x?version=${versionId}` })).status).toBe(404);
    expect((await call(addPicture, { ...route, path: '/x?name=a.png', rawBody: new Uint8Array(PNG) })).status).toBe(404);
    // The version of one person inside the project of another one.
    await uploadZip(stranger, page('Boshqa'));
    expect((await publishVersion(stranger, versionId, newSlug())).status).toBe(404);
    expect((await call(preview, { cookie: stranger.cookie, params: { id: stranger.projectId }, body: { versionId } })).status).toBe(404);
    expect((await call(upload, { params: { id: who.projectId }, rawBody: new Uint8Array(1) })).status).toBe(401);
    expect((await versions(who)).map((version) => version.id)).toEqual([versionId]);
  });

  it('asks a parent before a child under 16 goes public', async () => {
    const child = await owner(14);
    const slug = newSlug();
    await uploadZip(child, page('Bola'));
    const versionId = await newest(child);
    expect((await call(preview, { cookie: child.cookie, params: { id: child.projectId }, body: { versionId } })).status).toBe(200);
    const refused = await publishVersion(child, versionId, slug);
    expect([refused.status, refused.error?.code]).toEqual([403, 'CONSENT_REQUIRED']);
    expect((await open(slug)).status).toBe(404);
    await db.parentConsent.create({ data: { userId: child.user.id, parentEmail: 'ona@example.com', status: 'granted', tokenHash: `h${child.user.id}`, textVersion: 1, requestedAt: new Date() } });
    expect((await publishVersion(child, versionId, slug)).status).toBe(200);
    expect((await open(slug)).status).toBe(200);
  });

  it('lets administrators stop a site, look at it and allow it again', async () => {
    const [who, admin] = [await owner(), await makeUser({ role: 'admin' })];
    const slug = newSlug();
    const versionId = await publishPage(who, 'Shubhali', slug);
    const site = await db.site.findUniqueOrThrow({ where: { projectId: who.projectId } });
    const change = (cookie: string, body: unknown): Promise<Answer> => call(setStatus, { method: 'PATCH', cookie, params: { id: site.id }, body });

    expect((await change(who.cookie, { action: 'take_down', reason: 'Men adminman' })).status).toBe(404);
    expect((await change(admin.cookie, { action: 'take_down', reason: ' ' })).error?.fields).toHaveProperty('reason');
    expect((await change(admin.cookie, { action: 'take_down', reason: 'Parol yigʻyapti' })).status).toBe(200);
    const closed = await open(slug, '/', { 'if-none-match': '*' });
    expect([closed.status, await closed.text()]).toEqual([410, expect.not.stringContaining('Shubhali')]);
    expect((await publishVersion(who, versionId)).error?.code).toBe('SITE_TAKEN_DOWN');
    await call(unpublish, { cookie: who.cookie, params: { id: who.projectId } });
    expect((await db.site.findUniqueOrThrow({ where: { id: site.id } })).status).toBe('taken_down');

    expect((await call(adminPreview, { cookie: who.cookie, params: { id: site.id } })).status).toBe(404);
    const look = await call(adminPreview, { cookie: admin.cookie, params: { id: site.id } });
    expect(await (await open(new URL(look.data.url).hostname.split('.')[0] ?? '')).text()).toContain('Shubhali');

    expect((await change(admin.cookie, { action: 'restore' })).status).toBe(200);
    expect((await open(slug)).status).toBe(404);
    expect((await publishVersion(who, versionId)).status).toBe(200);
    expect((await open(slug)).status).toBe(200);
    const log = await db.auditLog.findMany({ where: { targetId: site.id }, orderBy: { createdAt: 'asc' } });
    expect(log.map((entry) => [entry.action, entry.actorId])).toEqual([['site.take_down', admin.user.id], ['site.restore', admin.user.id]]);
  });

  it('closes sites and previews of a blocked person', async () => {
    const who = await owner();
    const slug = newSlug();
    const versionId = await publishPage(who, 'Bloklangan', slug);
    const url = (await call(preview, { cookie: who.cookie, params: { id: who.projectId }, body: { versionId } })).data.url as string;
    await db.user.update({ where: { id: who.user.id }, data: { status: 'blocked' } });
    expect((await open(slug)).status).toBe(410);
    expect((await open(new URL(url).hostname.split('.')[0] ?? '')).status).toBe(410);
  });

  it('ends a preview after an hour and forgets the address before', async () => {
    const who = await owner();
    await uploadZip(who, page('Vaqtincha'));
    const versionId = await newest(who);
    const link = async (): Promise<string> => new URL((await call(preview, { cookie: who.cookie, params: { id: who.projectId }, body: { versionId } })).data.url).hostname.split('.')[0] ?? '';
    const [first, second] = [await link(), await link()];
    expect((await open(first)).status).toBe(410);
    expect((await open(second)).status).toBe(200);
    await db.siteVersion.update({ where: { id: versionId }, data: { previewExpiresAt: new Date(Date.now() - 1000) } });
    expect((await open(second)).status).toBe(410);
    expect((await open('p-')).status).toBe(410);
  });
});

describe('closing', () => {
  beforeEach(expectCleanDisk);

  it('takes a site offline without losing it', async () => {
    const who = await owner();
    const slug = newSlug();
    const versionId = await publishPage(who, 'Yopiladi', slug);
    expect((await call(unpublish, { cookie: who.cookie, params: { id: who.projectId } })).status).toBe(200);
    expect((await open(slug)).status).toBe(404);
    expect((await publishVersion(who, versionId)).status).toBe(200);
    expect((await open(slug)).status).toBe(200);
  });

  it('deletes files that nobody else uses, with the site, the project or the account', async () => {
    const [first, second, third] = [await owner(), await owner(), await owner()];
    const shared = '<!doctype html><html><body><h1>Umumiy</h1></body></html>';
    for (const [who, own] of [[first, 'a{}'], [second, 'b{}'], [third, 'c{}']] as const) await uploadZip(who, [...page('Umumiy'), { name: 'style.css', data: own }]);
    expect((await call(deleteSite, { method: 'DELETE', cookie: first.cookie, params: { id: first.projectId } })).status).toBe(200);
    expect([onDisk('a{}'), onDisk('b{}'), onDisk('c{}'), onDisk(shared)]).toEqual([false, true, true, true]);
    await deleteProject(second.user.id, second.projectId);
    expect([onDisk('b{}'), onDisk('c{}'), onDisk(shared)]).toEqual([false, true, true]);
    await db.user.update({ where: { id: third.user.id }, data: { passwordHash: await (await import('@node-rs/argon2')).hash('parol-uzun-1') } });
    await deleteAccount({ ...(await db.user.findUniqueOrThrow({ where: { id: third.user.id } })), sessionId: 'x' }, 'parol-uzun-1');
    expect([onDisk('c{}'), onDisk(shared)]).toEqual([false, false]);
    await expectCleanDisk();
  });

  it('survives many changes at the same time', async () => {
    const people = await Promise.all(Array.from({ length: 6 }, () => owner()));
    await Promise.all(people.flatMap((who, number) => [uploadZip(who, page('Bir xil')), uploadZip(who, page(`Oʻziniki ${number}`)), uploadZip(who, page('Bir xil'))]));
    for (const who of people) expect(await versions(who)).toHaveLength(1);
    await expectCleanDisk();
  });
});

describe('a careful look before publishing', () => {
  const look = (files: Record<string, string>, others: string[] = []) => inspect(Object.entries(files).map(([path, text]) => ({ path, text })), [...Object.keys(files), ...others]);

  it('finds links to files that do not exist', () => {
    const { missing } = look(
      {
        'index.html': `<link rel="stylesheet" href="css/style.css"><img src='Rasm/Mushuk.JPG'><a href="/haqimda">x</a><a href="yoq.html?a=1#b">y</a>
          <a href="https://example.com/x.html">z</a><a href="#top">t</a><a href="mailto:a@b.uz">m</a><a href="">e</a><!-- <img src="izoh.png"> --><script>const a = '<img src="' + b + '">';</script><script src="app.js"></script>`,
        'css/style.css': 'body{background:url("../rasm/fon.png")} /* url(izoh.png) */ a{background:url(data:image/png;base64,AAAA)}',
        'haqimda.html': '<img src="./rasm/fon.png">',
      },
      ['rasm/fon.png', 'rasm/mushuk.jpg'],
    );
    expect(missing).toEqual([
      { page: 'index.html', link: 'Rasm/Mushuk.JPG', similar: 'rasm/mushuk.jpg' },
      { page: 'index.html', link: 'yoq.html?a=1#b', similar: undefined },
      { page: 'index.html', link: 'app.js', similar: undefined },
    ]);
  });

  it('notices pages that ask for secrets or show them', () => {
    expect(look({ 'index.html': '<input name="p" type="password">' }).warnings).toEqual(['password']);
    expect(look({ 'index.html': '<input placeholder="Karta raqami"><input autocomplete="cc-number">' }).warnings).toEqual(['card']);
    expect(look({ 'app.js': `const token = '${'1234567890'}:${'A'.repeat(35)}';` }).warnings).toEqual(['secret']);
    expect(look({ 'index.html': '<a href="tel:+998901234567">Telefon</a>' }).warnings).toEqual(['phone']);
    expect(look({ 'index.html': '+998 (90) 123-45-67' }).warnings).toEqual(['phone']);
    expect(look({ 'index.html': '<h1>Kitob doʻkoni</h1><p>Narxi 998 000 soʻm</p>', 'app.js': 'const discard = 1;' }).warnings).toEqual([]);
  });

  it('is quick even for files written to be slow', () => {
    const started = Date.now();
    for (const piece of ['<input ', '<script ', '<!--', ' src="', 'url(', '/*', '998 ', '<style>', '%', 'href = ']) look({ 'index.html': piece.repeat(200_000 / piece.length), 'a.css': piece.repeat(200_000 / piece.length) });
    expect(Date.now() - started).toBeLessThan(3000);
  });

  it('tells administrators once about a page that asks for passwords', async () => {
    const who = await owner();
    await uploadZip(who, [{ name: 'index.html', data: '<form><input type="password"></form>' }]);
    await publishVersion(who, await newest(who), newSlug());
    await publishVersion(who, await newest(who));
    const site = await db.site.findUniqueOrThrow({ where: { projectId: who.projectId } });
    expect(await db.report.findMany({ where: { targetId: site.id } })).toMatchObject([{ kind: 'site', reason: 'phishing', details: 'auto: password', reporterId: null, status: 'open' }]);
  });
});
