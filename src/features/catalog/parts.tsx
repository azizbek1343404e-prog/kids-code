import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from '@/components/ui/cx';
import { Icon, type IconName } from '@/components/ui/icon';
import { Pill } from '@/components/ui/surface';
import type { CatalogItem } from '@/generated/prisma/client';
import { format, getMessages } from '@/lib/i18n';
import type { Category, YesNo } from './schema';

export const CATEGORY_ICONS: Record<Category, IconName> = {
  hosting: 'globe', database: 'database', ai: 'bolt', sms: 'chat', email: 'mail', maps: 'pin', data: 'list', storage: 'folder', domain: 'link', student: 'cap', tools: 'sliders',
};

const CARD_TONES = { yes: 'amber', no: 'green', unknown: 'neutral' } as const;

export function StatusPill({ status }: { status: string }) {
  const t = getMessages().catalog.status;
  return status === 'verified' ? <Pill tone="green" icon="check">{t.verified}</Pill> : <Pill tone="amber" icon="alert">{t.unverified}</Pill>;
}

export function ageText(minAge: number | null): string {
  const t = getMessages().catalog.age;
  if (minAge === null) return t.unknown;
  return minAge === 0 ? t.none : format(t.from, { age: minAge });
}

/** Card and age rule, the two things a teenager has to know first. */
export function RulePills({ item }: { item: CatalogItem }) {
  const t = getMessages().catalog;
  const card = item.cardNeeded as YesNo;
  return (
    <>
      <Pill tone={CARD_TONES[card]} icon="card">{t.card[card]}</Pill>
      <Pill tone={item.minAge === 0 ? 'green' : 'neutral'} icon="user">{ageText(item.minAge)}</Pill>
    </>
  );
}

export function ItemCard({ item, as: Heading = 'h3', showCategory = true }: { item: CatalogItem; as?: 'h2' | 'h3'; showCategory?: boolean }) {
  const t = getMessages().catalog;
  return (
    <Link href={`/catalog/${item.slug}`} className="glass flex h-full flex-col gap-3 p-5 hover:border-line-strong">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <Heading className="text-lg">{item.name}</Heading>
          {showCategory && <span className="text-sm text-dim">{t.categories[item.category as Category]}</span>}
        </span>
        <Icon name="arrow" className="mt-1 size-5 text-lime" />
      </span>
      <span className="text-muted">{item.summary}</span>
      <span className="mt-auto flex flex-wrap gap-2 pt-1">
        <StatusPill status={item.status} />
        <RulePills item={item} />
      </span>
    </Link>
  );
}

/** The first question of the catalog: what do you need? */
export function CategoryTile({ category, count }: { category: Category; count: number }) {
  const t = getMessages().catalog;
  return (
    <Link href={`/catalog?category=${category}`} className="glass flex h-full flex-col gap-2 p-4 hover:border-line-strong">
      <Icon name={CATEGORY_ICONS[category]} className="size-6 text-lime" />
      <span className="font-semibold leading-snug">{t.categories[category]}</span>
      <span className="mt-auto text-sm text-dim">{format(t.count, { count })}</span>
    </Link>
  );
}

/** A filter that works as a link, so it needs no JavaScript and can be shared. */
export function FilterChip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={cx(
        'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[0.95rem] font-medium whitespace-nowrap',
        active ? 'border-lime bg-lime/12 text-lime' : 'border-line-strong text-muted hover:text-text',
      )}
    >
      {active && <Icon name="check" className="size-4" />}
      {children}
    </Link>
  );
}

export function Lines({ text }: { text: string }) {
  return (
    <ul className="space-y-2">
      {text.split('\n').filter(Boolean).map((line) => (
        <li key={line} className="flex gap-2.5">
          <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-lime" aria-hidden="true" />
          <span className="min-w-0">{line}</span>
        </li>
      ))}
    </ul>
  );
}
