import type { Metadata } from 'next';
import { Card, PageHeader } from '@/components/ui/surface';
import { CatalogForm } from '@/features/catalog/admin-form';
import { EMPTY_ITEM, formOptions } from '@/features/catalog/admin-options';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().admin.catalog.newTitle });

export default async function NewCatalogItemPage() {
  const { admin } = getMessages();
  const t = admin.catalog;
  return (
    <div className="space-y-5">
      <PageHeader title={t.newTitle} lead={t.lead} back={{ href: '/admin/catalog', label: admin.tabs.catalog }} />
      <Card><CatalogForm item={EMPTY_ITEM} t={t.fields} submit={t.submitNew} done={t.created} options={await formOptions()} /></Card>
    </div>
  );
}
