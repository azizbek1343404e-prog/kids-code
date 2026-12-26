'use client';

import { useId, useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { useHydrated, useUi } from '@/components/ui/provider';
import { Notice, Progress } from '@/components/ui/surface';
import { sendFile } from '@/lib/api-client';
import type { Messages } from '@/lib/i18n';

type Result = { files: number; skipped: string[] };
type Props = { projectId: string; maxMb: number; t: Messages['hosting']['zip']; hint: string; tooBig: string };

export function ZipForm({ projectId, maxMb, t, hint, tooBig }: Props) {
  const id = useId();
  const { text } = useUi();
  const hydrated = useHydrated();
  const [percent, setPercent] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<Result | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get('zip');
    setResult(null);
    // The server checks again. Here it saves the person's mobile data.
    if (!(file instanceof File) || file.size === 0) return setProblem(t.missing);
    if (file.size > maxMb * 1024 * 1024) return setProblem(tooBig);
    setProblem('');
    setPercent(0);
    const answer = await sendFile<Result>(`/api/projects/${projectId}/site/upload`, file, { texts: text, onProgress: setPercent });
    setPercent(null);
    if (answer.ok) setResult(answer.data);
    else setProblem(answer.problem.message);
  }

  return (
    <div className="space-y-5">
      <form method="post" onSubmit={submit} className="space-y-5">
        <div className="space-y-1.5">
          <label htmlFor={id} className="block font-medium">{t.choose}</label>
          <input
            id={id}
            name="zip"
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            aria-describedby={`${id}-hint`}
            className="control file:mr-3 file:rounded-lg file:border-0 file:bg-glass-2 file:px-3 file:py-1.5 file:font-medium file:text-text"
          />
          <p id={`${id}-hint`} className="text-sm text-dim">{hint}</p>
        </div>
        {percent !== null && (
          <div className="space-y-2">
            <Progress value={percent} max={100} label={t.progress} />
            <p role="status" className="text-sm text-muted">{percent < 100 ? t.progress : t.checking}</p>
          </div>
        )}
        {problem && <Notice tone="error" role="alert">{problem}</Notice>}
        <Button type="submit" icon="upload" full busy={percent !== null} disabled={!hydrated} variant={result ? 'secondary' : 'primary'}>{t.submit}</Button>
      </form>
      {result && (
        <div role="status" className="space-y-4">
          <Notice tone="success" title={t.doneTitle.replace('{files}', String(result.files))}>
            {result.skipped.length > 0 && (
              <div className="space-y-2">
                <p>{t.skipped}</p>
                <ul className="list-disc space-y-1 pl-5 font-mono text-sm break-all">{result.skipped.map((name) => <li key={name}>{name}</li>)}</ul>
                <p>{t.skippedText}</p>
                <ButtonLink href="/server" variant="ghost" small icon="server" className="-ml-4">{t.skippedAction}</ButtonLink>
              </div>
            )}
          </Notice>
          <ButtonLink href={`/projects/${projectId}/site`} icon="arrow" full>{t.next}</ButtonLink>
        </div>
      )}
    </div>
  );
}
