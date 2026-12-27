import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ActionButton } from '@/components/ui/dialog';
import { Card, PageHeader } from '@/components/ui/surface';
import { Door } from '@/features/projects/door';
import { NotesForm, RenameProject } from '@/features/projects/forms';
import { MAX_NOTES } from '@/features/projects/service';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';
import { formatDate } from '@/lib/time';

export const generateMetadata = (): Metadata => ({ title: getMessages().projects.overview });

export default async function ProjectPage({ params }: PageProps<'/projects/[id]'>) {
  const user = await requireUser();
  const project = await db.project.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!project) notFound();
  const { projects: t, common } = getMessages();
  return (
    <div className="space-y-6">
      <PageHeader title={project.name} back={{ href: '/dashboard', label: common.nav.home }}>
        <RenameProject id={project.id} name={project.name} t={{ name: t.name, rename: t.rename }} save={common.save} />
      </PageHeader>
      <nav aria-label={t.doors} className="space-y-3">
        <Door href={`/projects/${project.id}/lab`} icon="card" title={t.lab} text={t.labText} />
        <Door href={`/projects/${project.id}/site`} icon="globe" title={t.site} text={t.siteText} />
        <Door href={`/mentor?project=${project.id}`} icon="chat" title={t.mentor} text={t.mentorText} />
        <Door href="/server" icon="server" title={t.server} text={t.serverText} />
      </nav>
      <Card>
        <NotesForm id={project.id} notes={project.notes} max={MAX_NOTES} t={{ notes: t.notes, notesHint: t.notesHint, notesPlaceholder: t.notesPlaceholder }} save={common.save} saved={common.saved} />
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-dim">{format(t.created, { date: formatDate(project.createdAt) })}</p>
        <ActionButton
          label={t.remove.action}
          path={`/api/projects/${project.id}`}
          method="DELETE"
          variant="danger"
          icon="trash"
          small
          goTo="/dashboard"
          confirm={{ title: format(t.remove.title, { name: project.name }), text: t.remove.text, action: t.remove.confirm }}
        />
      </div>
    </div>
  );
}
