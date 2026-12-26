import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Card, CardTitle, EmptyState, Pill } from '@/components/ui/surface';
import { env } from '@/config/env';
import { consentState } from '@/features/consent/service';
import { NewProjectButton } from '@/features/projects/forms';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().dashboard.title });

export default async function DashboardPage() {
  const user = await requireUser();
  const { dashboard: t, projects: projectText } = getMessages();
  const [projects, consent] = await Promise.all([
    db.project.findMany({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' }, include: { lab: { select: { id: true } }, site: { select: { status: true } } } }),
    consentState(user),
  ]);
  const steps = t.next;
  const latest = projects[0];
  const withLab = projects.find((project) => project.lab);
  const paid = await db.labPayment.count({ where: { project: { userId: user.id }, status: 'paid' } });
  /** The one thing to do now. The order follows the path of a beginner. */
  const next =
    latest && !withLab ? { ...steps.keys, text: format(steps.keys.text, { project: latest.name }), href: `/projects/${latest.id}/lab` }
    : withLab && paid === 0 ? { ...steps.payment, href: `/projects/${withLab.id}/lab?tab=pay` }
    : latest && !projects.some((project) => project.site) ? { ...steps.site, href: `/projects/${latest.id}/site?tab=editor` }
    : null;
  const newProject = { name: projectText.name, namePlaceholder: projectText.namePlaceholder, nameHint: projectText.nameHint, create: projectText.create };
  return (
    <div className="space-y-7">
      <h1 className="text-2xl sm:text-3xl">{format(t.hello, { nickname: user.nickname })}</h1>

      {(next || !latest) && (
        <section aria-labelledby="next-title" className="glass space-y-4 border-lime/45 p-5 sm:p-6">
          <p className="text-sm font-semibold text-lime">{steps.label}</p>
          <h2 id="next-title" className="text-xl">{(next ?? steps.project).title}</h2>
          <p className="text-muted">{(next ?? steps.project).text}</p>
          {next ? <ButtonLink href={next.href} icon="arrow">{next.action}</ButtonLink> : <NewProjectButton t={newProject} label={steps.project.action} />}
        </section>
      )}

      <section aria-labelledby="projects-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="projects-title" className="text-xl">{t.projects}</h2>
          {projects.length > 0 && <NewProjectButton t={newProject} label={t.newProject} variant="secondary" />}
        </div>
        {projects.length === 0 ? (
          <EmptyState icon="code" title={t.empty.title} text={t.empty.text} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {projects.map((project) => (
              <li key={project.id}>
                <Link href={`/projects/${project.id}`} className="glass flex h-full flex-col gap-3 p-5 hover:border-line-strong">
                  <span className="flex items-center justify-between gap-3 text-lg font-semibold">
                    <span className="min-w-0">{project.name}</span>
                    <Icon name="arrow" className="size-5 text-lime" />
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <Pill tone={project.lab ? 'cyan' : 'neutral'} icon="key">{`${t.chips.lab}: ${project.lab ? t.chips.labReady : t.chips.none}`}</Pill>
                    <Pill tone={project.site?.status === 'live' ? 'green' : 'neutral'} icon="globe">{`${t.chips.site}: ${project.site?.status === 'live' ? t.chips.siteLive : project.site ? t.chips.siteDraft : t.chips.none}`}</Pill>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {consent.needed && consent.status !== 'granted' && (
        <Card className="space-y-3">
          <CardTitle icon="shield">{t.consent.title}</CardTitle>
          <p className="text-muted">{consent.status === 'pending' ? format(t.consent.pending, { email: consent.parentEmail }) : format(t.consent.text, { age: env().CONSENT_AGE })}</p>
          <ButtonLink href="/settings#consent" variant="secondary">{t.consent.action}</ButtonLink>
        </Card>
      )}
    </div>
  );
}
