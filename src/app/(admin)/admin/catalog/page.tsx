import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { Card, Pill } from '@/components/ui/surface';
import { AdminHeader } from '@/features/admin/tabs';
import { StatusPill } from '@/features/catalog/parts';
import { isStale } from '@/features/catalog/rules';
import type { Category } from '@/features/catalog/schema';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';
import { formatDate } from '@/lib/time';

export const generateMetadata = (): Metadata => ({ title: getMessages().admin.tabs.catalog });

export default async function AdminCatalogPage() {
  const items = await db.catalogItem.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
  const { admin, catalog } = getMessages();
  const t = admin.catalog;
  return (
    <div className="space-y-5">
      <AdminHeader current="catalog" />
      <p className="text-muted">{t.lead}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>{format(t.count, { count: items.length, stale: items.filter((item) => isStale(item)).length })}</p>
        <ButtonLink href="/admin/catalog/new" icon="plus" small>{t.add}</ButtonLink>
      </div>
      <ul className="space-y-3">
        {items.map((item) => (
          <Card as="li" key={item.id} className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <h2 className="text-base">{item.name}</h2>
              <p className="text-sm text-dim">{catalog.categories[item.category as Category]}{item.checkedAt && ` · ${format(t.checked, { date: formatDate(item.checkedAt) })}`}</p>
              <p className="flex flex-wrap gap-2">
                <StatusPill status={item.status} />
                {item.hidden && <Pill tone="red" icon="eye">{t.hidden}</Pill>}
                {isStale(item) && <Pill tone="amber" icon="clock">{t.stale}</Pill>}
              </p>
            </div>
            <ButtonLink href={`/admin/catalog/${item.id}`} variant="secondary" small icon="edit" aria-label={`${t.edit}: ${item.name}`}>{t.edit}</ButtonLink>
          </Card>
        ))}
      </ul>
    </div>
  );
}
