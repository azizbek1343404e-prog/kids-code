import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Notice, PageHeader, Pill } from '@/components/ui/surface';
import { Chat } from '@/features/mentor/chat';
import { readLog } from '@/features/mentor/context';
import { FIRST_TOPICS, topicTitle } from '@/features/mentor/knowledge';
import { MAX_MESSAGE } from '@/features/mentor/schema';
import { mentorMode, questionsLeft, readHistory } from '@/features/mentor/service';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().mentor.title });

export default async function MentorPage({ searchParams }: PageProps<'/mentor'>) {
  const user = await requireUser();
  const query = await searchParams;
  const { mentor: t } = getMessages();
  const [{ mode, percent }, history, { left, max }, projects] = await Promise.all([
    mentorMode(user),
    readHistory(user.id),
    questionsLeft(user.id),
    db.project.findMany({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true } }),
  ]);
  if (mode === 'off') return <div className="space-y-5"><PageHeader title={t.title} /><Notice>{t.off}</Notice></div>;

  const project = projects.find(({ id }) => id === query.project)?.id ?? '';
  const log = project && typeof query.log === 'string' ? await readLog(project, query.log) : null;
  const { modes, sees } = t;
  const counts = { topics: Object.keys(t.lessons.topics).length, errors: Object.keys(t.lessons.errors).length };
  return (
    <div className="space-y-5">
      <PageHeader title={t.title} />
      {mode === 'consent' && (
        <Notice title={modes.consent.title}>
          <p>{modes.consent.text}</p>
          <div className="mt-3"><ButtonLink href="/settings#consent" variant="secondary" small>{modes.consent.action}</ButtonLink></div>
        </Notice>
      )}
      {mode === 'budget' && <Notice title={modes.budget.title}>{modes.budget.text}</Notice>}
      <Chat
        initial={history}
        projects={projects}
        project={project}
        log={log ? { id: log.id, about: format(t.log.about, { operation: log.operation, time: log.time }) } : undefined}
        draft={log ? t.log.ask : ''}
        topics={FIRST_TOPICS.map(topicTitle)}
        left={left}
        max={MAX_MESSAGE}
        t={{
          chat: t.chat, you: t.you, name: t.name, emptyTitle: t.empty.title, emptyText: `${t.lead} ${t.empty.text}`, question: t.question, placeholder: t.placeholder, send: t.send, busy: t.busy,
          warning: t.warning, left: t.left, none: format(t.none, { limit: max }), quick: t.quick.label, report: t.report, project: t.project.label, noProject: t.project.none,
          logTitle: t.log.title, logRemove: t.log.remove, clear: t.clear,
        }}
      >
        <details className="group">
          <summary className="flex min-h-11 items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-2">
              <Pill tone={mode === 'full' ? 'green' : 'cyan'}>{mode === 'full' ? modes.full.title : modes.demo.title}</Pill>
              <span className="text-muted">{sees.title}</span>
            </span>
            <Icon name="plus" className="size-5 text-dim group-open:rotate-45" />
          </summary>
          <div className="space-y-3 pt-3 text-muted">
            <p>{mode === 'full' ? format(modes.full.text, { percent }) : format(modes.demo.text, counts)}</p>
            <ul className="space-y-2">
              {sees.points.map((point) => <li key={point} className="flex gap-2.5"><Icon name="check" className="mt-1 size-4 text-green" /><span>{point}</span></li>)}
            </ul>
          </div>
        </details>
      </Chat>
    </div>
  );
}
