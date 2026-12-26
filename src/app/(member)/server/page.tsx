import type { Metadata } from 'next';
import { Icon } from '@/components/ui/icon';
import { Card, CardTitle, PageHeader, Pill } from '@/components/ui/surface';
import { Door } from '@/features/projects/door';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().hosting.server.title });

/** User code does not run on our servers yet. The plan is in docs/server-plan.md. */
export default async function ServerPage() {
  const user = await requireUser();
  const latest = await db.project.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' }, select: { id: true } });
  const { hosting, common } = getMessages();
  const t = hosting.server;
  const project = latest && `/projects/${latest.id}`;
  return (
    <div className="space-y-6">
      <PageHeader title={t.title} lead={t.lead} back={{ href: '/dashboard', label: common.nav.home }}>
        <Pill tone="amber" icon="clock">{t.soon}</Pill>
      </PageHeader>
      <section aria-labelledby="now-title" className="space-y-3">
        <h2 id="now-title" className="text-xl">{t.nowTitle}</h2>
        <Door href={project ? `${project}/lab?tab=examples&kind=bot` : '/dashboard'} icon="play" title={t.now.local.title} text={t.now.local.text} />
        <Door href="/catalog?category=hosting" icon="grid" title={t.now.catalog.title} text={t.now.catalog.text} />
        <Door href={project ? `${project}/site` : '/dashboard'} icon="globe" title={t.now.site.title} text={t.now.site.text} />
      </section>
      <Card className="space-y-4">
        <CardTitle icon="server">{t.planTitle}</CardTitle>
        <ul className="space-y-2.5">
          {t.plan.map((item) => <li key={item} className="flex items-start gap-3"><Icon name="clock" className="mt-1 size-4 text-amber" />{item}</li>)}
        </ul>
      </Card>
      <Card className="space-y-3">
        <CardTitle icon="shield">{t.whyTitle}</CardTitle>
        <p className="text-muted">{t.why}</p>
      </Card>
    </div>
  );
}
