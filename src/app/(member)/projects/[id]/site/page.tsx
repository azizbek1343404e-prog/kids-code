import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader, Tabs } from '@/components/ui/surface';
import { CodeTab } from '@/features/hosting/tabs/code';
import { MainTab } from '@/features/hosting/tabs/main';
import { ZipTab } from '@/features/hosting/tabs/zip';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().hosting.title });

const TABS = ['main', 'editor', 'zip'] as const;

export default async function SitePage({ params, searchParams }: PageProps<'/projects/[id]/site'>) {
  const user = await requireUser();
  const project = await db.project.findFirst({ where: { id: (await params).id, userId: user.id }, include: { site: { include: { versions: { orderBy: { number: 'desc' } } } } } });
  if (!project) notFound();
  const t = getMessages().hosting;
  const query = await searchParams;
  const tab = TABS.find((name) => name === query.tab) ?? 'main';
  const base = `/projects/${project.id}/site`;
  return (
    <div className="space-y-6">
      <PageHeader title={t.title} back={{ href: `/projects/${project.id}`, label: project.name }} />
      <Tabs label={t.tabs.label} current={tab} items={TABS.map((key) => ({ key, label: t.tabs[key], href: key === 'main' ? base : `${base}?tab=${key}` }))} />
      {tab === 'main' && <MainTab project={project} site={project.site} user={user} />}
      {tab === 'editor' && <CodeTab projectId={project.id} />}
      {tab === 'zip' && <ZipTab projectId={project.id} hasSite={project.site !== null} />}
    </div>
  );
}
