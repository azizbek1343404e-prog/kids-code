import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, EmptyState, Notice, PageHeader } from '@/components/ui/surface';
import { ConsentDecision } from '@/features/consent/decision';
import { findConsent } from '@/features/consent/service';
import { format, getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().consent.title, robots: { index: false } });

export default async function ConsentPage({ params }: PageProps<'/consent/[token]'>) {
  const { token } = await params;
  const { consent: t, errors } = getMessages();
  const consent = await findConsent(token);
  if (!consent) return <EmptyState icon="clock" title={t.invalidTitle} text={errors.CONSENT_INVALID} />;

  const result = consent.status === 'granted' || consent.status === 'declined' || consent.status === 'withdrawn' ? t.results[consent.status] : null;
  const lists = [
    { title: t.opensTitle, points: t.opens },
    { title: t.storesTitle, points: t.stores },
    { title: t.safeTitle, points: t.safe },
  ];
  return (
    <div className="space-y-6">
      {result && <Notice tone={consent.status === 'granted' ? 'success' : 'info'} role="status" title={result.title}>{result.text}</Notice>}
      <PageHeader title={t.title} lead={format(t.who, { nickname: consent.user.nickname })} />
      {lists.map((list) => (
        <Card key={list.title} className="space-y-3">
          <h2 className="text-lg">{list.title}</h2>
          <ul className="list-disc space-y-2 pl-5 text-muted marker:text-lime">{list.points.map((point) => <li key={point}>{point}</li>)}</ul>
        </Card>
      ))}
      <p className="text-muted">{t.withdrawNote}</p>
      <ConsentDecision token={token} status={consent.status} t={{ grant: t.grant, decline: t.decline, withdraw: t.withdraw, grantAgain: t.grantAgain }} />
      <p className="text-center"><Link href="/privacy" className="inline-flex min-h-11 items-center text-muted underline underline-offset-4">{t.privacy}</Link></p>
    </div>
  );
}
