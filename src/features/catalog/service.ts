import 'server-only';
import type { CatalogItem } from '@/generated/prisma/client';
import { audit } from '@/lib/audit';
import { db } from '@/lib/db';
import { AppError, fieldError } from '@/lib/errors';
import { searchKey, uzbekLetters } from '@/lib/typography';
import { CATEGORIES, type CatalogInput, type Category } from './schema';

export type Filters = { q: string; category: Category | null; card: boolean; teen: boolean; parent: boolean; long: boolean; saved: boolean };
export const SWITCHES = ['card', 'teen', 'parent', 'long', 'saved'] as const;

type Query = Record<string, string | string[] | undefined>;

export function readFilters(query: Query): Filters {
  const one = (name: string): string => (Array.isArray(query[name]) ? query[name][0] : query[name]) ?? '';
  const category = one('category') as Category;
  return {
    q: one('q').trim().slice(0, 80),
    category: CATEGORIES.includes(category) ? category : null,
    card: one('card') === '1',
    teen: one('teen') === '1',
    parent: one('parent') === '1',
    long: one('long') === '1',
    saved: one('saved') === '1',
  };
}

/** The address of the catalog with some filters changed. */
export function catalogHref(filters: Filters, change: Partial<Filters> = {}): string {
  const next = { ...filters, ...change };
  const query = new URLSearchParams();
  if (next.q) query.set('q', next.q);
  if (next.category) query.set('category', next.category);
  for (const name of SWITCHES) if (next[name]) query.set(name, '1');
  const text = query.toString();
  return text ? `/catalog?${text}` : '/catalog';
}

/** Entries are written by hand with ' and ", readers get proper letters. Addresses stay as they are. */
function forReaders(item: CatalogItem): CatalogItem {
  const { name, summary, gives, limits, duration, ageNote } = item;
  return {
    ...item,
    name: uzbekLetters(name),
    summary: uzbekLetters(summary),
    gives: uzbekLetters(gives),
    limits: uzbekLetters(limits),
    duration: uzbekLetters(duration),
    ageNote: uzbekLetters(ageNote),
  };
}

/** Everything visitors may see: by category, inside a category verified entries first, then by name. */
export async function visibleItems(): Promise<CatalogItem[]> {
  const items = await db.catalogItem.findMany({ where: { hidden: false } });
  const place = (item: CatalogItem): number => CATEGORIES.indexOf(item.category as Category);
  return items
    .map(forReaders)
    .sort((a, b) => place(a) - place(b) || Number(b.status === 'verified') - Number(a.status === 'verified') || a.name.localeCompare(b.name));
}

export async function savedIds(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  return new Set((await db.catalogSave.findMany({ where: { userId }, select: { itemId: true } })).map((row) => row.itemId));
}

/** The catalog is small, so filtering in memory is simple and works the same on both databases. */
export function applyFilters(items: CatalogItem[], filters: Filters, saved: Set<string>, categoryName: (category: string) => string): CatalogItem[] {
  const words = searchKey(filters.q).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filters.category && item.category !== filters.category) return false;
    if (filters.card && item.cardNeeded !== 'no') return false;
    if (filters.teen && (item.minAge === null || item.minAge > 13)) return false;
    if (filters.parent && item.parentConsent !== 'yes') return false;
    if (filters.long && !item.longTerm) return false;
    if (filters.saved && !saved.has(item.id)) return false;
    if (words.length === 0) return true;
    const text = searchKey([item.name, item.summary, item.gives, categoryName(item.category)].join(' '));
    return words.every((word) => text.includes(word));
  });
}

async function visibleItem(id: string): Promise<CatalogItem> {
  const item = await db.catalogItem.findFirst({ where: { id, hidden: false } });
  if (!item) throw new AppError('NOT_FOUND');
  return item;
}

export async function saveItem(userId: string, itemId: string): Promise<void> {
  await visibleItem(itemId);
  await db.catalogSave.upsert({ where: { userId_itemId: { userId, itemId } }, create: { userId, itemId }, update: {} });
}

export async function unsaveItem(userId: string, itemId: string): Promise<void> {
  await db.catalogSave.deleteMany({ where: { userId, itemId } });
}

// ---------- For administrators ----------

function toRow({ checkedAt, ...input }: CatalogInput) {
  return { ...input, checkedAt: checkedAt ? new Date(`${checkedAt}T00:00:00Z`) : null };
}

async function checkSlugs(input: CatalogInput, id?: string): Promise<void> {
  const same = await db.catalogItem.findUnique({ where: { slug: input.slug }, select: { id: true } });
  if (same && same.id !== id) throw fieldError('slug', 'SLUG_TAKEN');
  if (!input.alternativeSlug) return;
  const alternative = await db.catalogItem.findUnique({ where: { slug: input.alternativeSlug }, select: { id: true } });
  if (!alternative || alternative.id === id) throw fieldError('alternativeSlug', 'FIELD_INVALID');
}

export async function createItem(adminId: string, input: CatalogInput): Promise<{ id: string }> {
  await checkSlugs(input);
  const { id } = await db.catalogItem.create({ data: toRow(input) });
  await audit(adminId, 'catalog.create', { type: 'catalog', id }, { slug: input.slug, status: input.status });
  return { id };
}

export async function updateItem(adminId: string, id: string, input: CatalogInput): Promise<void> {
  const before = await db.catalogItem.findUnique({ where: { id }, select: { slug: true } });
  if (!before) throw new AppError('NOT_FOUND');
  await checkSlugs(input, id);
  await db.$transaction([
    db.catalogItem.update({ where: { id }, data: toRow(input) }),
    db.catalogItem.updateMany({ where: { alternativeSlug: before.slug }, data: { alternativeSlug: input.slug } }),
  ]);
  await audit(adminId, 'catalog.update', { type: 'catalog', id }, { slug: input.slug, status: input.status, hidden: input.hidden });
}

export async function deleteItem(adminId: string, id: string): Promise<void> {
  const item = await db.catalogItem.findUnique({ where: { id }, select: { slug: true } });
  if (!item) throw new AppError('NOT_FOUND');
  await db.$transaction([
    db.catalogItem.delete({ where: { id } }),
    db.catalogItem.updateMany({ where: { alternativeSlug: item.slug }, data: { alternativeSlug: '' } }),
  ]);
  await audit(adminId, 'catalog.delete', { type: 'catalog', id }, { slug: item.slug });
}
