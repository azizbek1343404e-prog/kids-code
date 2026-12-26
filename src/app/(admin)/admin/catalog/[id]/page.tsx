import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button';
import { ActionButton } from '@/components/ui/dialog';
import { Card, PageHeader } from '@/components/ui/surface';
import { CatalogForm } from '@/features/catalog/admin-form';
import { formOptions, toInput } from '@/features/catalog/admin-options';
import { db } from '@/lib/db';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().admin.catalog.editTitle });

export default async function EditCatalogItemPage({ params }: PageProps<'/admin/catalog/[id]'>) {
  const { id } = await params;
  const item = await db.catalogItem.findUnique({ where: { id } });
  if (!item) notFound();
  const { admin } = getMessages();
  const t = admin.catalog;
  return (
    <div className="space-y-5">
      <PageHeader title={t.editTitle} lead={t.lead} back={{ href: '/admin/catalog', label: admin.tabs.catalog }} />
      <Card><CatalogForm key={item.updatedAt.getTime()} id={item.id} item={toInput(item)} t={t.fields} submit={t.submitEdit} done={t.saved} options={await formOptions(item.id)} /></Card>
      <div className="flex flex-wrap gap-3">
        {!item.hidden && <ButtonLink href={`/catalog/${item.slug}`} variant="secondary" icon="eye">{t.open}</ButtonLink>}
        <ActionButton label={t.remove.label} variant="danger" icon="trash" path={`/api/admin/catalog/${item.id}`} method="DELETE" confirm={t.remove} doneText={t.remove.done} goTo="/admin/catalog" />
      </div>
    </div>
  );
}
