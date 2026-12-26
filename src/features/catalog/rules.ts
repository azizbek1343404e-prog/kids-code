import type { CatalogItem } from '@/generated/prisma/client';
import { DAY, localYear } from '@/lib/time';

/** After this many days a fact should be read again. */
export const STALE_DAYS = 90;
const ADULT = 18;

type Rules = Pick<CatalogItem, 'minAge' | 'parentConsent' | 'cardNeeded'>;

/**
 * Only the birth year is known, so nobody is told "you may" before their birthday.
 * soon = the needed age is reached at some point this year.
 */
export type Fit = 'fits' | 'soon' | 'young' | 'parent' | 'unknown';

export function fitFor(item: Rules, birthYear: number, now = new Date()): Fit {
  if (item.minAge === null) return 'unknown';
  if (item.minAge === 0) return 'fits';
  const turns = localYear(now) - birthYear;
  if (turns < item.minAge) return 'young';
  if (turns === item.minAge) return 'soon';
  if (item.parentConsent === 'yes' && turns <= ADULT) return 'parent';
  return 'fits';
}

/** Somebody who cannot use a service sees another one. A way around the rule is never shown. */
export function needsAlternative(item: Rules, birthYear: number | null): boolean {
  if (item.cardNeeded === 'yes') return true;
  if (birthYear === null) return (item.minAge ?? 0) >= ADULT;
  return ['soon', 'young'].includes(fitFor(item, birthYear));
}

export function alternativeFor(item: CatalogItem, all: CatalogItem[], birthYear: number | null): CatalogItem | null {
  const suits = (other: CatalogItem | undefined): other is CatalogItem =>
    other !== undefined &&
    other.id !== item.id &&
    !other.hidden &&
    other.cardNeeded === 'no' &&
    (birthYear === null ? other.minAge !== null && other.minAge < ADULT : fitFor(other, birthYear) === 'fits');
  const chosen = all.find((other) => other.slug === item.alternativeSlug);
  if (suits(chosen)) return chosen;
  return all.find((other) => other.category === item.category && other.status === 'verified' && suits(other)) ?? null;
}

export const isStale = (item: Pick<CatalogItem, 'checkedAt'>, now = Date.now()): boolean =>
  item.checkedAt !== null && now - item.checkedAt.getTime() > STALE_DAYS * DAY;
