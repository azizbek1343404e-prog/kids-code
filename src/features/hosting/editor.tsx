'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { CopyValue } from '@/components/ui/copy';
import { cx } from '@/components/ui/cx';
import { DialogButton } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { useHydrated, useUi } from '@/components/ui/provider';
import { Notice, Skeleton } from '@/components/ui/surface';
import { callApi, sendFile, type ApiResult } from '@/lib/api-client';
import type { Messages } from '@/lib/i18n';
import type { EditorFiles } from './drafts';
import { PreviewFrame, type PreviewText } from './preview';
import { PICTURE_TYPES, shrinkPicture } from './shrink';

type EditorText = Messages['hosting']['editor'];
type CodeFile = EditorFiles['files'][number];
type Props = { projectId: string; initial: EditorFiles; maxLength: number; t: EditorText; previewText: PreviewText };

/** Characters that take two or three taps on a phone keyboard. */
const SYMBOLS = ['<', '>', '/', '=', '"', "'", '{', '}', '(', ')', ';', ':', '#', '.', '!', '-', '+', '*', '_', '[', ']', '&', '|', '$'];
const FILE_NAME = /^[a-z0-9][a-z0-9_-]{0,60}\.(?:html|css|js)$/i;

const textOf = (files: CodeFile[], path: string): string | undefined => files.find((file) => file.path === path)?.text;

function difference(saved: CodeFile[], files: CodeFile[]): { changed: CodeFile[]; removed: string[] } {
  return {
    changed: files.filter(({ path, text }) => textOf(saved, path) !== text),
    removed: saved.filter(({ path }) => textOf(files, path) === undefined).map(({ path }) => path),
  };
}

// ---------- Unsaved code survives a closed tab or an empty battery ----------

type Kept = { version: string; changed: CodeFile[]; removed: string[] };

function readKept(key: string, { version, files }: EditorFiles): CodeFile[] | null {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? 'null') as Kept | null;
    // Written for other files, for example before a new ZIP was uploaded.
    if (!kept || kept.version !== version) return null;
    const known = files.filter(({ path }) => !kept.removed.includes(path)).map((file) => kept.changed.find(({ path }) => path === file.path) ?? file);
    return [...known, ...kept.changed.filter(({ path }) => textOf(files, path) === undefined)];
  } catch {
    return null;
  }
}

function keep(key: string, value: Kept | null): void {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Private windows may have no storage. Saving on the server still works.
  }
}

// ---------- Parts ----------

function NewFile({ t, taken, onCreate }: { t: EditorText; taken: string[]; onCreate: (path: string) => void }) {
  const [problem, setProblem] = useState('');
  return (
    <DialogButton label={t.newFile} title={t.newFile} variant="ghost" icon="plus" small>
      {(close) => (
        <form
          noValidate
          className="space-y-5"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const path = String(new FormData(event.currentTarget).get('path')).trim();
            const wrong = !FILE_NAME.test(path) ? t.fileNameWrong : taken.some((name) => name.toLowerCase() === path.toLowerCase()) ? t.fileNameTaken : '';
            setProblem(wrong);
            if (wrong) return;
            close();
            onCreate(path);
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor="new-file" className="block font-medium">{t.fileName}</label>
            <input id="new-file" name="path" className="control font-mono" autoFocus autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={66} aria-invalid={problem ? true : undefined} aria-describedby="new-file-hint new-file-error" />
            <p id="new-file-hint" className="text-sm text-dim">{t.fileNameHint}</p>
            <p id="new-file-error" role="alert" className="text-sm font-medium text-red">{problem}</p>
          </div>
          <Button type="submit" full>{t.create}</Button>
        </form>
      )}
    </DialogButton>
  );
}

function RemoveFile({ path, t, onRemove }: { path: string; t: EditorText; onRemove: () => void }) {
  const { text } = useUi();
  return (
    <DialogButton label={t.removeFile} title={t.removeTitle.replace('{file}', path)} variant="ghost" icon="trash" small>
      {(close) => (
        <>
          <p className="text-muted">{t.removeText}</p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close}>{text.cancel}</Button>
            <Button
              variant="danger"
              onClick={() => {
                close();
                onRemove();
              }}
            >
              {t.removeAction}
            </Button>
          </div>
        </>
      )}
    </DialogButton>
  );
}

/** Keeps the phone keyboard open: the text field does not lose the focus. */
function Key({ children, onPress, wide }: { children: ReactNode; onPress: () => void; wide?: boolean }) {
  return (
    <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={onPress} className={cx('grid h-11 shrink-0 place-items-center rounded-control border border-line bg-glass font-mono text-lg hover:border-text', wide ? 'px-3 text-sm' : 'w-11')}>
      {children}
    </button>
  );
}

// ---------- The editor ----------

export function Editor(props: Props) {
  const hydrated = useHydrated();
  // What is kept on the phone is only known in the browser.
  return hydrated ? <Workspace {...props} /> : <Skeleton className="h-96" />;
}

function Workspace({ projectId, initial, maxLength, t, previewText }: Props) {
  const key = `kc-code-${projectId}`;
  const { text, toast } = useUi();
  const [version, setVersion] = useState(initial.version);
  const [saved, setSaved] = useState(initial.files);
  const [kept] = useState(() => readKept(key, initial));
  const [files, setFiles] = useState(kept ?? initial.files);
  const [restored, setRestored] = useState(kept !== null);
  const [others, setOthers] = useState(initial.others);
  const [active, setActive] = useState('index.html');
  const [busy, setBusy] = useState<'save' | 'picture' | null>(null);
  const [problem, setProblem] = useState('');
  const [picture, setPicture] = useState('');
  const [url, setUrl] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);

  const { changed, removed } = difference(saved, files);
  const dirty = changed.length + removed.length > 0;

  useEffect(() => {
    const timer = setTimeout(() => {
      const now = difference(saved, files);
      keep(key, now.changed.length + now.removed.length > 0 ? { version, ...now } : null);
    }, 400);
    return () => clearTimeout(timer);
  }, [key, version, saved, files]);

  useEffect(() => {
    if (url) result.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }, [url]);

  const change = (value: string): void => setFiles((all) => all.map((file) => (file.path === active ? { ...file, text: value } : file)));

  function insert(piece: string): void {
    const field = area.current;
    if (!field) return;
    field.focus();
    // The old command is the only one that keeps "undo" working.
    if (document.execCommand('insertText', false, piece)) return;
    field.setRangeText(piece, field.selectionStart, field.selectionEnd, 'end');
    change(field.value);
  }

  async function save(): Promise<void> {
    setBusy('save');
    setProblem('');
    const site = `/api/projects/${projectId}/site`;
    const answer: ApiResult<{ url: string; version?: string }> =
      version && !dirty
        ? await callApi(`${site}/preview`, { body: { versionId: version }, texts: text })
        : await callApi(`${site}/code`, { body: { files: changed, remove: removed }, texts: text });
    setBusy(null);
    if (!answer.ok) {
      const { fields, message } = answer.problem;
      return setProblem(Object.values(fields ?? {})[0] ?? message);
    }
    if (answer.data.version) {
      setVersion(answer.data.version);
      setSaved(files);
      toast(t.saved);
    }
    setRestored(false);
    setUrl(answer.data.url);
  }

  async function addPicture(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy('picture');
    setProblem('');
    setPicture('');
    const small = await shrinkPicture(file);
    // A picture that was made smaller is always a JPEG.
    const name = small === file ? file.name : `${file.name.replace(/\.[^.]*$/, '')}.jpg`;
    const answer = small && (await sendFile<{ path: string; version: string }>(`/api/projects/${projectId}/site/picture?name=${encodeURIComponent(name)}`, small, { texts: text }));
    setBusy(null);
    if (!answer) return setProblem(t.pictureProblem);
    if (!answer.ok) return setProblem(answer.problem.message);
    const { path, version: next } = answer.data;
    setVersion(next);
    setOthers((all) => (all.includes(path) ? all : [...all, path]));
    setPicture(path);
  }

  const pictureCode = t.pictureCode.raw.replace('{path}', picture);
  return (
    <div className="space-y-5">
      {restored && (
        <Notice tone="info" title={t.restored}>
          <Button
            variant="ghost"
            small
            icon="back"
            className="-ml-4"
            onClick={() => {
              setFiles(saved);
              setActive('index.html');
              setRestored(false);
            }}
          >
            {t.restoredUndo}
          </Button>
        </Notice>
      )}

      <div className="space-y-2">
        <div role="group" aria-label={t.files} className="scroll-x -mx-1 flex items-center gap-2 px-1 py-1">
          {files.map(({ path }) => (
            <button
              key={path}
              type="button"
              aria-pressed={path === active}
              onClick={() => setActive(path)}
              className={cx('min-h-11 shrink-0 rounded-control border px-3.5 font-mono text-sm', path === active ? 'border-lime bg-lime/10 text-lime' : 'border-line-strong text-muted hover:text-text')}
            >
              {path}
            </button>
          ))}
          <NewFile
            t={t}
            taken={[...files.map(({ path }) => path), ...others]}
            onCreate={(path) => {
              setFiles((all) => [...all, { path, text: /\.html$/i.test(path) ? t.newPage.raw : '' }]);
              setActive(path);
            }}
          />
        </div>

        <textarea
          key={active}
          ref={area}
          aria-label={active}
          value={textOf(files, active) ?? ''}
          onChange={(event) => change(event.target.value)}
          maxLength={maxLength}
          rows={16}
          wrap="soft"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          className="control min-h-72 resize-y font-mono leading-relaxed"
        />

        <div role="group" aria-label={t.symbols} className="scroll-x -mx-1 flex gap-1.5 px-1 py-1">
          <Key wide onPress={() => insert('  ')}>{t.indent}</Key>
          {SYMBOLS.map((symbol) => <Key key={symbol} onPress={() => insert(symbol)}>{symbol}</Key>)}
        </div>
      </div>

      {problem && <Notice tone="error" role="alert">{problem}</Notice>}
      <div className="space-y-2">
        <Button icon="play" full busy={busy === 'save'} disabled={busy !== null} onClick={save}>{t.submit}</Button>
        <p role="status" className="min-h-6 text-center text-sm text-dim">{dirty && t.unsaved}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <input ref={picker} type="file" accept={PICTURE_TYPES.join(',')} onChange={addPicture} className="sr-only" tabIndex={-1} aria-hidden="true" />
        <Button variant="secondary" small icon="plus" busy={busy === 'picture'} disabled={busy !== null} onClick={() => picker.current?.click()}>{t.picture}</Button>
        {active !== 'index.html' && (
          <RemoveFile
            path={active}
            t={t}
            onRemove={() => {
              setFiles((all) => all.filter(({ path }) => path !== active));
              setActive('index.html');
            }}
          />
        )}
      </div>
      {picture && (
        <Notice tone="success" title={t.pictureDone} role="status">
          <div className="space-y-3 pt-1">
            <CopyValue value={pictureCode} />
            {/\.html?$/i.test(active) && <Button variant="secondary" small icon="code" onClick={() => insert(pictureCode)}>{t.pictureInsert}</Button>}
          </div>
        </Notice>
      )}
      {others.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 items-center gap-2 text-muted hover:text-text">
            <Icon name="folder" />
            {`${t.others}: ${others.length}`}
          </summary>
          <ul className="space-y-1 pl-7 font-mono text-sm break-all text-muted">{others.map((path) => <li key={path}>{path}</li>)}</ul>
        </details>
      )}

      {url && (
        <div ref={result} className="scroll-mt-20 space-y-4">
          <PreviewFrame url={url} t={previewText} />
          {!dirty && <ButtonLink href={`/projects/${projectId}/site`} icon="arrow" full>{t.next}</ButtonLink>}
        </div>
      )}
    </div>
  );
}
