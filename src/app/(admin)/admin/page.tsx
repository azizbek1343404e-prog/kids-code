import type { Metadata } from 'next';
import { AdminHeader } from '@/features/admin/tabs';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().admin.title });

export default function AdminPage() {
  return <AdminHeader current="overview" />;
}
