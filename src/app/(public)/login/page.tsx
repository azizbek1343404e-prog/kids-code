import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, PageHeader } from '@/components/ui/surface';
import { LoginForm } from '@/features/account/forms';
import { currentUser, safeNext } from '@/lib/auth';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().auth.login.submit });

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  const t = getMessages().auth;
  return (
    <div className="space-y-6">
      <PageHeader title={t.login.title} lead={t.login.lead} />
      <Card>
        <LoginForm t={t} next={next} />
      </Card>
      <p className="text-center text-muted">
        {t.login.noAccount} <Link href="/signup" className="font-medium text-lime underline underline-offset-4">{t.login.signup}</Link>
      </p>
    </div>
  );
}
