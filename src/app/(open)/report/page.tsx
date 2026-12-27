import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Card, PageHeader } from '@/components/ui/surface';
import { ReportForm } from '@/features/reports/form';
import { MAX_REPORT_DETAILS, REASONS, REPORT_KINDS, type ReportKind } from '@/features/reports/schema';
import { reportTarget } from '@/features/reports/service';
import { currentUser } from '@/lib/auth';
import { format, getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().reports.title, robots: { index: false } });

export default async function ReportPage({ searchParams }: PageProps<'/report'>) {
  const { kind, id } = await searchParams;
  if (typeof kind !== 'string' || typeof id !== 'string' || !REPORT_KINDS.includes(kind as ReportKind)) notFound();
  const target = await reportTarget(kind as ReportKind, id, (await currentUser())?.id ?? null);
  if (!target) notFound();
  const { reports: t, common } = getMessages();
  const isCatalog = kind === 'catalog';
  const [title, lead] = isCatalog ? [t.catalogTitle, t.catalogLead] : kind === 'mentor' ? [t.mentorTitle, t.mentorLead] : [t.title, t.lead];
  return (
    <div className="space-y-5">
      <PageHeader title={title} lead={format(lead, { name: target.name })} back={{ href: target.back, label: t.back }} />
      <Card>
        <ReportForm
          kind={kind}
          targetId={target.id}
          reasons={REASONS[kind as ReportKind].map((reason) => ({ value: reason, label: t.reasons[reason] }))}
          back={target.back}
          max={MAX_REPORT_DETAILS}
          t={{ reason: t.reason, details: t.details, detailsHint: t.detailsHint, optional: common.optional, send: t.send, sentTitle: t.sentTitle, sentText: t.sentText, back: t.back }}
        />
      </Card>
      {!isCatalog && <p className="text-muted">{t.danger}</p>}
    </div>
  );
}
