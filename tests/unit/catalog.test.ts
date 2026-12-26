import { beforeAll, describe, expect, it } from 'vitest';
import { PATCH as editItem, DELETE as removeItem } from '@/app/api/admin/catalog/[id]/route';
import { POST as addItem } from '@/app/api/admin/catalog/route';
import { DELETE as unsave, POST as save } from '@/app/api/catalog/[id]/save/route';
import { POST as report } from '@/app/api/reports/route';
import { alternativeFor, fitFor, isStale, needsAlternative } from '@/features/catalog/rules';
import { catalogSchema, type CatalogInput } from '@/features/catalog/schema';
import { applyFilters, catalogHref, readFilters, savedIds, visibleItems } from '@/features/catalog/service';
import type { CatalogItem } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { DAY, localYear } from '@/lib/time';
import { CATALOG, CHECKED_AT } from '../../prisma/catalog';
import { call, makeUser } from '../helpers/app';

const input = (change: Partial<CatalogInput> = {}): CatalogInput => ({
  name: "Sinov xizmati", slug: 'sinov-xizmati', category: 'hosting', summary: "Sinov uchun", gives: "1 GB joy", limits: '', duration: '', longTerm: true,
  cardNeeded: 'no', minAge: 13, parentConsent: 'no', ageNote: '', officialUrl: 'https://example.com/', sourceUrl: '', checkedAt: '', status: 'unverified',
  alternativeSlug: '', hidden: false, ...change,
});

const asInput = (item: (typeof CATALOG)[number]): CatalogInput => ({
  name: item.name, slug: item.slug, category: item.category as CatalogInput['category'], summary: item.summary, gives: item.gives.join('\n'),
  limits: (item.limits ?? []).join('\n'), duration: item.duration, longTerm: item.longTerm, cardNeeded: item.card, minAge: item.age, parentConsent: item.parent,
  ageNote: item.ageNote ?? '', officialUrl: item.url, sourceUrl: item.source ?? '', checkedAt: item.verified ? CHECKED_AT : '',
  status: item.verified ? 'verified' : 'unverified', alternativeSlug: item.alternative ?? '', hidden: false,
});

const item = (change: Partial<CatalogItem>): CatalogItem =>
  ({ id: change.slug ?? 'x', slug: 'x', name: 'X', category: 'hosting', hidden: false, status: 'verified', cardNeeded: 'no', minAge: 13, parentConsent: 'no', alternativeSlug: '', ...change }) as CatalogItem;

const bornFor = (age: number): number => localYear() - age;

describe('first entries', () => {
  it('follow the same rules as entries of administrators', () => {
    const slugs = new Set(CATALOG.map((entry) => entry.slug));
    expect(slugs.size).toBe(CATALOG.length);
    for (const entry of CATALOG) {
      const parsed = catalogSchema.safeParse(asInput(entry));
      expect(parsed.error?.issues, entry.slug).toBeUndefined();
      if (entry.alternative) expect(slugs, entry.slug).toContain(entry.alternative);
    }
  });

  it('show no numbers that nobody has read on an official page', () => {
    for (const entry of CATALOG.filter((candidate) => !candidate.verified)) {
      expect([...entry.gives, ...(entry.limits ?? []), entry.duration].join(' '), entry.slug).not.toMatch(/\d/);
    }
    expect(CATALOG.filter((entry) => entry.verified && !entry.source)).toEqual([]);
  });

  it('cover every category of the brief', () => {
    for (const category of ['hosting', 'database', 'ai', 'sms', 'email', 'maps', 'storage', 'domain', 'student']) {
      expect(CATALOG.some((entry) => entry.category === category), category).toBe(true);
    }
  });
});

describe('who may use a service', () => {
  it('never promises anything before a birthday', () => {
    expect(fitFor(item({ minAge: 13 }), bornFor(12))).toBe('young');
    expect(fitFor(item({ minAge: 13 }), bornFor(13))).toBe('soon');
    expect(fitFor(item({ minAge: 13 }), bornFor(14))).toBe('fits');
    expect(fitFor(item({ minAge: 0 }), bornFor(12))).toBe('fits');
    expect(fitFor(item({ minAge: null }), bornFor(17))).toBe('unknown');
    expect(fitFor(item({ minAge: 13, parentConsent: 'yes' }), bornFor(15))).toBe('parent');
    expect(fitFor(item({ minAge: 13, parentConsent: 'yes' }), bornFor(19))).toBe('fits');
  });

  it('offers another service that suits the age and needs no card', () => {
    const adult = item({ slug: 'adult', minAge: 18, alternativeSlug: 'needs-card' });
    const all = [adult, item({ slug: 'needs-card', cardNeeded: 'yes' }), item({ slug: 'old', minAge: 16 }), item({ slug: 'hidden', minAge: 0, hidden: true }), item({ slug: 'good', minAge: 13 }), item({ slug: 'other', category: 'ai', minAge: 0 })];
    expect(needsAlternative(adult, bornFor(15))).toBe(true);
    expect(alternativeFor(adult, all, bornFor(15))?.slug).toBe('good');
    expect(alternativeFor(adult, all, bornFor(12))).toBeNull();
    expect(needsAlternative(adult, bornFor(20))).toBe(false);
    expect(needsAlternative(item({ cardNeeded: 'yes' }), bornFor(20))).toBe(true);
    expect(needsAlternative(adult, null)).toBe(true);
  });

  it('asks to read a fact again after 90 days', () => {
    expect(isStale({ checkedAt: new Date(Date.now() - 89 * DAY) })).toBe(false);
    expect(isStale({ checkedAt: new Date(Date.now() - 91 * DAY) })).toBe(true);
    expect(isStale({ checkedAt: null })).toBe(false);
  });
});

describe('catalog', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  let member: Awaited<ReturnType<typeof makeUser>>;
  let first = '';
  let hidden = '';

  beforeAll(async () => {
    admin = await makeUser({ role: 'admin' });
    member = await makeUser({ age: 14 });
    const add = async (change: Partial<CatalogInput>): Promise<string> => (await call(addItem, { cookie: admin.cookie, body: input(change) })).data.id;
    first = await add({ slug: 'bir', name: "Bir", summary: "O'quvchilar bazasi", category: 'database' });
    await add({ slug: 'ikki', name: 'Ikki', cardNeeded: 'yes', minAge: 18, longTerm: false });
    await add({ slug: 'uch', name: 'Uch', minAge: null, parentConsent: 'yes', cardNeeded: 'unknown' });
    hidden = await add({ slug: 'yashirin', name: 'Yashirin', hidden: true });
  });

  const found = async (query: Record<string, string>, userId?: string): Promise<string[]> => {
    const filters = readFilters(query);
    return applyFilters(await visibleItems(), filters, await savedIds(userId), (name) => (name === 'database' ? 'Maʼlumotlar bazasi' : name)).map((entry) => entry.slug);
  };

  it('finds entries by words and filters', async () => {
    expect((await found({})).sort()).toEqual(['bir', 'ikki', 'uch']);
    expect(await found({ q: "OQUVCHI ma'lumotlar" })).toEqual(['bir']);
    expect(await found({ q: 'yoq narsa' })).toEqual([]);
    expect(await found({ card: '1' })).toEqual(['bir']);
    expect(await found({ teen: '1' })).toEqual(['bir']);
    expect(await found({ parent: '1' })).toEqual(['uch']);
    expect((await found({ long: '1' })).sort()).toEqual(['bir', 'uch']);
    expect(await found({ category: 'database' })).toEqual(['bir']);
    expect((await found({ category: 'yoq' })).length).toBe(3);
  });

  it('keeps the other filters in every link', () => {
    const filters = readFilters({ q: 'baza', category: 'database', card: '1' });
    expect(catalogHref(filters, { teen: true })).toBe('/catalog?q=baza&category=database&card=1&teen=1');
    expect(catalogHref(filters, { q: '', category: null, card: false })).toBe('/catalog');
  });

  it('lets members save entries, but not hidden or missing ones', async () => {
    const params = { id: first };
    expect((await call(save, { params })).status).toBe(401);
    expect((await call(save, { cookie: member.cookie, params })).status).toBe(200);
    expect((await call(save, { cookie: member.cookie, params })).status).toBe(200);
    expect(await found({ saved: '1' }, member.user.id)).toEqual(['bir']);
    expect(await found({ saved: '1' }, admin.user.id)).toEqual([]);
    expect((await call(save, { cookie: member.cookie, params: { id: hidden } })).status).toBe(404);
    expect((await call(unsave, { method: 'DELETE', cookie: member.cookie, params })).status).toBe(200);
    expect(await found({ saved: '1' }, member.user.id)).toEqual([]);
  });

  it('is changed only by administrators, and every change is recorded', async () => {
    expect((await call(addItem, { cookie: member.cookie, body: input() })).status).toBe(404);
    expect((await call(editItem, { method: 'PATCH', cookie: member.cookie, params: { id: first }, body: input() })).status).toBe(404);
    expect((await call(removeItem, { method: 'DELETE', cookie: member.cookie, params: { id: first } })).status).toBe(404);

    const { data } = await call(addItem, { cookie: admin.cookie, body: input({ slug: 'vaqtincha' }) });
    const params = { id: data.id as string };
    // Entries that point to it as the alternative follow a new address and forget a deleted one.
    const other = (await call(addItem, { cookie: admin.cookie, body: input({ slug: 'boshqa', alternativeSlug: 'vaqtincha', hidden: true }) })).data.id as string;
    const pointsTo = async () => (await db.catalogItem.findUniqueOrThrow({ where: { id: other } })).alternativeSlug;
    expect((await call(editItem, { method: 'PATCH', cookie: admin.cookie, params, body: input({ slug: 'yangi-manzil', name: 'Yangi nom' }) })).status).toBe(200);
    expect((await db.catalogItem.findUniqueOrThrow({ where: params })).name).toBe('Yangi nom');
    expect(await pointsTo()).toBe('yangi-manzil');
    expect((await call(removeItem, { method: 'DELETE', cookie: admin.cookie, params })).status).toBe(200);
    expect(await pointsTo()).toBe('');
    const log = await db.auditLog.findMany({ where: { targetId: params.id }, orderBy: { createdAt: 'asc' } });
    expect(log.map((entry) => entry.action)).toEqual(['catalog.create', 'catalog.update', 'catalog.delete']);
    expect(log.every((entry) => entry.actorId === admin.user.id)).toBe(true);
  });

  it('accepts "verified" only with a page and a day', async () => {
    const send = async (change: Partial<CatalogInput>) => (await call(addItem, { cookie: admin.cookie, body: input({ slug: 'tekshiruv', status: 'verified', ...change }) })).error?.fields;
    expect(Object.keys((await send({})) ?? {}).sort()).toEqual(['checkedAt', 'sourceUrl']);
    expect(await send({ sourceUrl: 'https://example.com/pricing', checkedAt: '2999-01-01' })).toHaveProperty('checkedAt');
    expect(await send({ sourceUrl: 'http://example.com/pricing', checkedAt: '2026-12-01' })).toHaveProperty('sourceUrl');
    expect(await send({ officialUrl: 'javascript:alert(1)' })).toHaveProperty('officialUrl');
    expect((await call(addItem, { cookie: admin.cookie, body: input({ slug: 'bir' }) })).error?.fields).toHaveProperty('slug');
    expect((await call(addItem, { cookie: admin.cookie, body: input({ slug: 'yangi', alternativeSlug: 'yoq' }) })).error?.fields).toHaveProperty('alternativeSlug');
  });
});

describe('reports', () => {
  const headers = (address: string) => ({ 'x-forwarded-for': address });

  it('can be sent by guests about public things only', async () => {
    const { id } = await db.catalogItem.create({ data: { ...input({ slug: 'xabar' }), checkedAt: null } });
    const body = { kind: 'catalog', targetId: id, reason: 'changed', details: ' Limit 500 MB boʻldi ' };
    expect((await call(report, { body, headers: headers('198.51.100.1') })).status).toBe(200);
    expect(await db.report.findFirstOrThrow({ where: { targetId: id } })).toMatchObject({ kind: 'catalog', reason: 'changed', details: 'Limit 500 MB boʻldi', reporterId: null, status: 'open' });
    expect((await call(report, { body: { ...body, reason: 'phishing' }, headers: headers('198.51.100.1') })).error?.fields).toHaveProperty('reason');
    expect((await call(report, { body: { ...body, reason: undefined }, headers: headers('198.51.100.1') })).error?.fields).toHaveProperty('reason');
    expect((await call(report, { body: { ...body, targetId: 'yoq' }, headers: headers('198.51.100.1') })).status).toBe(404);
    const owner = await makeUser();
    await db.portfolio.create({ data: { userId: owner.user.id } });
    expect((await call(report, { body: { kind: 'portfolio', targetId: owner.user.id, reason: 'abuse' }, headers: headers('198.51.100.1') })).status).toBe(404);
  });

  it('are limited, so nobody can flood the administrators', async () => {
    const { id } = await db.catalogItem.create({ data: { ...input({ slug: 'kop-xabar' }), checkedAt: null } });
    const body = { kind: 'catalog', targetId: id, reason: 'broken' };
    const statuses: number[] = [];
    for (let turn = 0; turn < 11; turn += 1) statuses.push((await call(report, { body, headers: headers('198.51.100.2') })).status);
    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
