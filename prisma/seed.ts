// Fills the catalog. Safe to run again: entries that exist stay as administrators left them.
// npm run db:seed -- --overwrite  puts the texts of prisma/catalog.ts back.
import { db } from '@/lib/db';
import { CATALOG, CHECKED_AT } from './catalog';

const overwrite = process.argv.includes('--overwrite');
const known = new Set((await db.catalogItem.findMany({ select: { slug: true } })).map((item) => item.slug));
let written = 0;

for (const item of CATALOG) {
  if (known.has(item.slug) && !overwrite) continue;
  const data = {
    name: item.name,
    category: item.category,
    summary: item.summary,
    gives: item.gives.join('\n'),
    limits: (item.limits ?? []).join('\n'),
    duration: item.duration,
    longTerm: item.longTerm,
    cardNeeded: item.card,
    minAge: item.age,
    parentConsent: item.parent,
    ageNote: item.ageNote ?? '',
    officialUrl: item.url,
    sourceUrl: item.source ?? '',
    checkedAt: item.verified ? new Date(`${CHECKED_AT}T00:00:00Z`) : null,
    status: item.verified ? 'verified' : 'unverified',
    alternativeSlug: item.alternative ?? '',
  };
  await db.catalogItem.upsert({ where: { slug: item.slug }, create: { slug: item.slug, ...data }, update: data });
  written += 1;
}

console.log(`Catalog: ${written} written, ${CATALOG.length - written} left as they were.`);
await db.$disconnect();
