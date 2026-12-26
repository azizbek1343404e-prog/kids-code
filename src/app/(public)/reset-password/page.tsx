import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { Card, EmptyState, PageHeader } from '@/components/ui/surface';
import { ResetForm } from '@/features/account/forms';
import { isResetTokenValid } from '@/features/account/service';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().auth.reset.title, robots: { index: false } });

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { token } = await searchParams;
  const { auth: t, errors } = getMessages();
  if (typeof token !== 'string' || !(await isResetTokenValid(token))) {
    return (
      <EmptyState icon="clock" title={t.reset.invalidTitle} text={errors.RESET_INVALID}>
        <ButtonLink href="/forgot-password">{t.reset.again}</ButtonLink>
      </EmptyState>
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader title={t.reset.title} lead={t.reset.lead} />
      <Card>
        <ResetForm t={t} token={token} />
      </Card>
    </div>
  );
}
