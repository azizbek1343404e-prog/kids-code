import { ButtonLink } from '@/components/ui/button';
import { ActionButton } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Card, CardTitle, EmptyState, Pill, Tabs } from '@/components/ui/surface';
import type { LabAccount, LabLog } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';
import { getLimit } from '@/lib/limits';
import { formatClock, formatDate } from '@/lib/time';
import type { CallProblem } from '../types';

const PAGE = 25;

/** JSON with line breaks, form fields one per line, anything else as it came. */
export function prettyBody(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return /^[\w.%+-]+=/.test(text) && !text.includes('\n') ? [...new URLSearchParams(text)].map(([name, value]) => `${name} = ${value}`).join('\n') : text;
  }
}

const headerLines = (json: string): string => Object.entries(JSON.parse(json) as Record<string, string>).map(([name, value]) => `${name}: ${value}`).join('\n');

export async function LogTab({ lab, filter, chosen, before }: { lab: LabAccount; filter: 'all' | 'errors'; chosen?: string; before?: string }) {
  const { log: t } = getMessages().lab;
  const { projectId } = lab;
  const base = `/projects/${projectId}/lab?tab=log`;
  const cursor = before && /^\d{13}$/.test(before) ? new Date(Number(before)) : undefined;
  const [entries, open, max] = await Promise.all([
    db.labLog.findMany({ where: { projectId, ...(filter === 'errors' && { failed: true }), ...(cursor && { createdAt: { lt: cursor } }) }, orderBy: { createdAt: 'desc' }, take: PAGE + 1 }),
    chosen ? db.labLog.findFirst({ where: { id: chosen, projectId } }) : null,
    getLimit('labLogsPerProject'),
  ]);
  const page = entries.slice(0, PAGE).filter((entry) => entry.id !== open?.id);
  const oldest = entries[PAGE - 1];
  return (
    <div className="space-y-5">
      <Card className="space-y-3">
        <CardTitle icon="list">{t.title}</CardTitle>
        <p className="text-muted">{t.text}</p>
      </Card>
      {open && <Entry entry={open} open />}
      <Tabs label={t.filter} current={filter} items={[{ key: 'all', label: t.all, href: base }, { key: 'errors', label: t.errors, href: `${base}&filter=errors` }]} />
      {entries.length === 0 ? (
        <EmptyState icon="list" title={filter === 'errors' ? t.emptyErrors : t.empty} text={filter === 'errors' ? t.emptyErrorsText : t.emptyText} />
      ) : (
        <>
          <ul className="space-y-2.5">{page.map((entry) => <li key={entry.id}><Entry entry={entry} /></li>)}</ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {entries.length > PAGE && oldest ? <ButtonLink href={`${base}${filter === 'errors' ? '&filter=errors' : ''}&before=${oldest.createdAt.getTime()}`} variant="secondary" small>{t.older}</ButtonLink> : <span />}
            <ActionButton label={t.clear} path={`/api/projects/${projectId}/lab/logs`} method="DELETE" variant="danger" icon="trash" small goTo={base} confirm={{ title: t.clearTitle, text: t.clearText, action: t.clearConfirm }} />
          </div>
          <p className="text-sm text-dim">{format(t.limit, { max })}</p>
        </>
      )}
    </div>
  );
}

function Entry({ entry, open }: { entry: LabLog; open?: boolean }) {
  const { log: t, problems } = getMessages().lab;
  const answered = entry.responseStatus !== null;
  return (
    <details open={open} id={`log-${entry.id}`} className="group glass overflow-hidden" data-operation={entry.operation} data-failed={entry.failed}>
      <summary className="flex min-h-13 items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-mono text-[0.95rem] font-medium">{entry.operation}</span>
          <span className="block text-sm text-dim">{`${formatClock(entry.createdAt)} · ${t.sources[entry.source as keyof typeof t.sources]} · ${format(t.ms, { ms: entry.durationMs })}`}</span>
        </span>
        <Pill tone={entry.failed ? 'red' : 'green'}>{answered ? `HTTP ${entry.responseStatus}` : t.noResponse}</Pill>
        <Icon name="plus" className="size-5 text-dim group-open:rotate-45" />
      </summary>
      <div className="space-y-4 border-t border-line p-4">
        <p className="text-sm break-all text-muted">{`${formatDate(entry.createdAt)} · POST ${entry.url}`}</p>
        <Message title={t.request} headers={headerLines(entry.requestHeaders)} body={entry.requestBody} empty={t.emptyBody} />
        {answered ? (
          <Message title={t.response} headers={headerLines(entry.responseHeaders)} body={entry.responseBody} empty={t.emptyBody} />
        ) : (
          <p className="font-medium text-red">{problems[entry.error as CallProblem] ?? t.noResponse}</p>
        )}
        <div className="flex flex-wrap gap-2.5">
          <ActionButton label={t.replay} path={`/api/projects/${entry.projectId}/lab/logs/${entry.id}/replay`} icon="refresh" small doneText={t.replayed} />
          <ButtonLink href={`/mentor?project=${entry.projectId}&log=${entry.id}`} variant="secondary" small icon="chat">{t.askMentor}</ButtonLink>
        </div>
      </div>
    </details>
  );
}

function Message({ title, headers, body, empty }: { title: string; headers: string; body: string; empty: string }) {
  return (
    <section className="space-y-1.5">
      <h3 className="font-sans text-sm font-medium text-dim">{title}</h3>
      <pre tabIndex={0} aria-label={title} className="scroll-x max-h-96 overflow-y-auto rounded-control border border-line bg-[#05080c] p-3.5 font-mono text-[0.8rem] leading-relaxed">
        {headers && <span className="text-dim">{`${headers}\n\n`}</span>}
        {body ? prettyBody(body) : empty}
      </pre>
    </section>
  );
}
