import 'server-only';
import type { CatalogItem } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { getMessages } from '@/lib/i18n';
import { localDay } from '@/lib/time';
import { CATEGORIES, YES_NO, type CatalogInput, type Category, type YesNo } from './schema';

/** Choices of the admin form. */
export async function formOptions(exceptId?: string) {
  const { catalog, common, admin } = getMessages();
  const others = await db.catalogItem.findMany({ where: { NOT: { id: exceptId ?? '' } }, orderBy: { name: 'asc' }, select: { slug: true, name: true } });
  const yesNo: Record<YesNo, string> = { yes: common.yes, no: common.no, unknown: common.unknown };
  return {
    categories: CATEGORIES.map((value) => ({ value, label: catalog.categories[value] })),
    yesNo: YES_NO.map((value) => ({ value, label: yesNo[value] })),
    statuses: (['unverified', 'verified'] as const).map((value) => ({ value, label: catalog.status[value] })),
    alternatives: [{ value: '', label: admin.catalog.fields.noAlternative }, ...others.map(({ slug, name }) => ({ value: slug, label: name }))],
  };
}

export const EMPTY_ITEM: CatalogInput = {
  name: '', slug: '', category: 'hosting', summary: '', gives: '', limits: '', duration: '', longTerm: true, cardNeeded: 'unknown', minAge: null,
  parentConsent: 'unknown', ageNote: '', officialUrl: '', sourceUrl: '', checkedAt: '', status: 'unverified', alternativeSlug: '', hidden: false,
};

export function toInput(item: CatalogItem): CatalogInput {
  return {
    name: item.name,
    slug: item.slug,
    category: item.category as Category,
    summary: item.summary,
    gives: item.gives,
    limits: item.limits,
    duration: item.duration,
    longTerm: item.longTerm,
    cardNeeded: item.cardNeeded as YesNo,
    minAge: item.minAge,
    parentConsent: item.parentConsent as YesNo,
    ageNote: item.ageNote,
    officialUrl: item.officialUrl,
    sourceUrl: item.sourceUrl,
    checkedAt: item.checkedAt ? localDay(item.checkedAt) : '',
    status: item.status === 'verified' ? 'verified' : 'unverified',
    alternativeSlug: item.alternativeSlug,
    hidden: item.hidden,
  };
}
