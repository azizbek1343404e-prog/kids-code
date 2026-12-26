import type { Metadata } from 'next';
import { Card, PageHeader } from '@/components/ui/surface';
import { ForgotForm } from '@/features/account/forms';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().auth.forgot.title });

export default function ForgotPasswordPage() {
  const t = getMessages().auth;
  return (
    <div className="space-y-6">
      <PageHeader title={t.forgot.title} lead={t.forgot.lead} back={{ href: '/login', label: t.forgot.back }} />
      <Card>
        <ForgotForm t={t} />
      </Card>
    </div>
  );
}
