'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ActionButton } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { useHydrated, useUi } from '@/components/ui/provider';
import { Notice, Pill } from '@/components/ui/surface';
import { callApi, type ApiProblem } from '@/lib/api-client';
import { MentorText } from './text';

type Message = { id: string; role: 'user' | 'mentor'; text: string; quick: string[]; stored: boolean };

type Texts = {
  chat: string; you: string; name: string; emptyTitle: string; emptyText: string; question: string; placeholder: string; send: string; busy: string;
  warning: string; left: string; none: string; quick: string; report: string; project: string; noProject: string;
  logTitle: string; logRemove: string; clear: { action: string; title: string; text: string; confirm: string };
};

type Props = {
  initial: Message[];
  projects: { id: string; name: string }[];
  project: string;
  /** An entry of the Payment Lab log the reader wants to talk about. */
  log?: { id: string; about: string };
  /** What stands in the field at the beginning. */
  draft: string;
  topics: string[];
  left: number;
  max: number;
  t: Texts;
  children: ReactNode;
};

export function Chat({ initial, projects, project: firstProject, log: firstLog, draft, topics, left: firstLeft, max, t, children }: Props) {
  const router = useRouter();
  const { text: ui } = useUi();
  const hydrated = useHydrated();
  const [messages, setMessages] = useState(initial);
  const [project, setProject] = useState(firstProject);
  const [log, setLog] = useState(firstLog);
  const [text, setText] = useState(draft);
  const [waiting, setWaiting] = useState('');
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [left, setLeft] = useState(firstLeft);
  const lastAnswer = useRef<HTMLLIElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const hasAnswered = useRef(false);

  // The newest answer is what the reader wants to see: at once when the page opens, with the focus after a question.
  useEffect(() => {
    lastAnswer.current?.scrollIntoView({ block: 'start', behavior: hasAnswered.current ? 'smooth' : 'instant' });
    if (hasAnswered.current) lastAnswer.current?.focus({ preventScroll: true });
  }, [messages]);

  async function ask(question: string) {
    const message = question.trim();
    if (!message || waiting) return;
    setWaiting(message);
    setText('');
    setProblem(null);
    const result = await callApi<{ messages: Message[]; left: number }>('/api/mentor', {
      body: { message, ...(project && { projectId: project }), ...(log && { logId: log.id }) },
      texts: ui,
    });
    setWaiting('');
    if (!result.ok) {
      setText(message);
      setProblem(result.problem);
      field.current?.focus();
      return;
    }
    hasAnswered.current = true;
    setLog(undefined);
    setLeft(result.data.left);
    setMessages((list) => [...list, ...result.data.messages]);
    // The browser keeps the page for the "back" button, so it has to know about the new messages. The log is done with.
    if (log) router.replace(`/mentor?project=${project}`, { scroll: false });
    else router.refresh();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // On a phone Enter makes a new line, because there the button is close to the thumb.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || !matchMedia('(pointer: fine)').matches) return;
    event.preventDefault();
    void ask(text);
  }

  const last = messages.at(-1);
  const buttons = waiting ? [] : last ? last.quick : topics;
  const isOver = left <= 0;
  const fieldProblem = problem?.fields?.message ?? problem?.message;

  return (
    <div className="space-y-5">
      <div className="glass space-y-2 px-4 py-3 sm:px-5">
        {projects.length > 0 && (
          <label className="flex items-center gap-3">
            <span className="text-muted">{t.project}</span>
            <select className="control min-w-0 flex-1" value={project} disabled={!hydrated} onChange={(event) => { setProject(event.target.value); setLog(undefined); }}>
              <option value="" className="bg-ink-2 text-text">{t.noProject}</option>
              {projects.map(({ id, name }) => <option key={id} value={id} className="bg-ink-2 text-text">{name}</option>)}
            </select>
          </label>
        )}
        {children}
      </div>

      <section aria-label={t.chat} className="space-y-4">
        {messages.length === 0 && !waiting ? (
          <div className="space-y-2">
            <h2 className="text-lg">{t.emptyTitle}</h2>
            <p className="text-muted">{t.emptyText}</p>
          </div>
        ) : (
          <ol className="space-y-4">
            {messages.map((message) => (
              <li
                key={message.id}
                ref={message === last ? lastAnswer : undefined}
                tabIndex={message.role === 'mentor' ? -1 : undefined}
                data-role={message.role}
                className={message.role === 'mentor' ? 'scroll-mt-4 rounded-card rounded-bl-md border border-cyan/40 bg-cyan/8 p-4' : 'ml-8 rounded-card rounded-br-md bg-glass-2 p-4'}
              >
                <Name role={message.role} t={t} />
                {message.role === 'mentor' ? <MentorText text={message.text} canCall={!message.stored} /> : <p className="break-words whitespace-pre-wrap">{message.text}</p>}
                {message.role === 'mentor' && message.stored && (
                  <Link href={`/report?kind=mentor&id=${message.id}`} className="mt-2 -mb-2 -ml-1 inline-flex min-h-9 items-center gap-1.5 px-1 text-sm text-dim hover:text-text">
                    <Icon name="flag" className="size-4" /> {t.report}
                  </Link>
                )}
              </li>
            ))}
            {waiting && (
              <>
                <li className="ml-8 rounded-card rounded-br-md bg-glass-2 p-4"><Name role="user" t={t} /><p className="break-words whitespace-pre-wrap">{waiting}</p></li>
                <li className="mr-8 rounded-card rounded-bl-md border border-cyan/40 bg-cyan/8 p-4"><p className="animate-pulse-soft text-muted">{`${t.busy}…`}</p></li>
              </>
            )}
          </ol>
        )}
        <p role="status" className="sr-only">{waiting && t.busy}</p>
        {buttons.length > 0 && !isOver && (
          <div role="group" aria-label={t.quick} className="flex flex-wrap gap-2">
            {buttons.map((label) => <Button key={label} variant="secondary" small disabled={!hydrated} onClick={() => ask(label)}>{label}</Button>)}
          </div>
        )}
        {messages.length > 0 && (
          <ActionButton label={t.clear.action} path="/api/mentor" method="DELETE" variant="ghost" icon="trash" small onDone={() => setMessages([])} confirm={{ title: t.clear.title, text: t.clear.text, action: t.clear.confirm }} />
        )}
      </section>

      {/* Above the tab bar on phones. */}
      <form
        className="glass-solid sticky bottom-20 z-10 space-y-2 p-3 lg:bottom-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void ask(text);
        }}
      >
        {log && (
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-sm text-muted">{t.logTitle} <Pill tone="cyan" icon="list">{log.about}</Pill></p>
            <button type="button" aria-label={t.logRemove} onClick={() => setLog(undefined)} className="grid size-11 shrink-0 place-items-center rounded-control text-muted hover:text-text"><Icon name="x" /></button>
          </div>
        )}
        {fieldProblem && <Notice tone="error" role="alert">{fieldProblem}</Notice>}
        {isOver ? (
          <p className="px-1 py-2 font-medium">{t.none}</p>
        ) : (
          <div className="flex items-end gap-2">
            <textarea
              ref={field}
              name="message"
              rows={1}
              maxLength={max}
              aria-label={t.question}
              placeholder={t.placeholder}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
              className="control field-sizing-content max-h-44 resize-none"
            />
            <button type="submit" aria-label={t.send} disabled={!hydrated || Boolean(waiting) || !text.trim()} className="grid size-12 shrink-0 place-items-center rounded-control bg-lime text-ink disabled:bg-glass-2 disabled:text-dim">
              <Icon name="arrow" />
            </button>
          </div>
        )}
        <p className="px-1 text-sm text-dim">{[t.warning, !isOver && `${t.left.replace('{left}', String(left))}.`].filter(Boolean).join(' ')}</p>
      </form>
    </div>
  );
}

function Name({ role, t }: { role: 'user' | 'mentor'; t: Texts }) {
  return <p className={`mb-1 text-sm ${role === 'mentor' ? 'text-cyan' : 'text-dim'}`}>{role === 'mentor' ? t.name : t.you}</p>;
}
