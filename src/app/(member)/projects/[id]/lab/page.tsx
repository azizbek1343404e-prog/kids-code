import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ActionButton } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { PageHeader, Tabs } from '@/components/ui/surface';
import { isKind, isLanguage } from '@/features/lab/examples';
import { LabLabel } from '@/features/lab/label';
import { CheckTab } from '@/features/lab/tabs/check';
import { ExamplesTab } from '@/features/lab/tabs/examples';
import { LogTab } from '@/features/lab/tabs/log';
import { PayTab } from '@/features/lab/tabs/pay';
import { StartTab } from '@/features/lab/tabs/start';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().lab.title });

const TABS = ['start', 'pay', 'check', 'log', 'examples'] as const;
const text = (value: string | string[] | undefined): string => (typeof value === 'string' ? value : '');

export default async function LabPage({ params, searchParams }: PageProps<'/projects/[id]/lab'>) {
  const user = await requireUser();
  const project = await db.project.findFirst({ where: { id: (await params).id, userId: user.id }, include: { lab: true, _count: { select: { payments: true } } } });
  if (!project) notFound();
  const t = getMessages().lab;
  const { lab } = project;
  const base = `/projects/${project.id}/lab`;
  const header = <PageHeader title={t.title} back={{ href: `/projects/${project.id}`, label: project.name }} />;

  if (!lab) {
    return (
      <div className="space-y-6">
        {header}
        <section aria-labelledby="intro-title" className="glass space-y-5 border-lime/45 p-5 sm:p-6">
          <h2 id="intro-title" className="text-xl">{t.intro.title}</h2>
          <p className="text-muted">{t.intro.text}</p>
          <ul className="space-y-2.5">
            {t.intro.points.map((point) => <li key={point} className="flex items-start gap-3"><Icon name="check" className="mt-1 size-5 text-lime" />{point}</li>)}
          </ul>
          <ActionButton label={t.intro.action} path={`/api/${base.slice(1)}`} icon="key" variant="primary" full />
        </section>
        <LabLabel detailed />
      </div>
    );
  }

  const query = await searchParams;
  const tab = TABS.find((name) => name === query.tab) ?? 'start';
  return (
    <div className="space-y-6">
      {header}
      <LabLabel />
      <Tabs label={t.tabs.label} current={tab} items={TABS.map((key) => ({ key, label: t.tabs[key], href: key === 'start' ? base : `${base}?tab=${key}` }))} />
      {tab === 'start' && <StartTab lab={lab} hasPayments={project._count.payments > 0} />}
      {tab === 'pay' && <PayTab lab={lab} />}
      {tab === 'check' && <CheckTab lab={lab} provider={query.provider === 'click' ? 'click' : 'payme'} />}
      {tab === 'log' && <LogTab lab={lab} filter={query.filter === 'errors' ? 'errors' : 'all'} chosen={text(query.log)} before={text(query.before)} />}
      {tab === 'examples' && <ExamplesTab lab={lab} language={isLanguage(query.lang) ? query.lang : 'python'} kind={isKind(query.kind) ? query.kind : 'site'} />}
    </div>
  );
}
