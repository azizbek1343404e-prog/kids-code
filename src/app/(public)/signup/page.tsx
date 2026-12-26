import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, PageHeader } from '@/components/ui/surface';
import { SignUpForm } from '@/features/account/forms';
import { currentUser } from '@/lib/auth';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().auth.signup.title });

export default async function SignUpPage() {
  if (await currentUser()) redirect('/dashboard');
  const t = getMessages().auth;
  return (
    <div className="space-y-6">
      <PageHeader title={t.signup.title} lead={t.signup.lead} />
      <Card>
        <SignUpForm t={t} />
      </Card>
      <p className="text-center text-muted">
        {t.signup.haveAccount} <Link href="/login" className="font-medium text-lime underline underline-offset-4">{t.signup.login}</Link>
      </p>
      <p className="text-center text-sm text-dim">
        {t.signup.privacy} <Link href="/privacy" className="text-muted underline underline-offset-4">{t.signup.privacyLink}</Link>
      </p>
    </div>
  );
}
