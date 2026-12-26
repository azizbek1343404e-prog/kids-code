'use client';

import { useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { useHydrated, useUi } from '@/components/ui/provider';
import { callApi } from '@/lib/api-client';
import type { Messages } from '@/lib/i18n';

export type PreviewText = Messages['hosting']['preview'];

/** A site inside our page. It lives on another host, and it cannot move the window it is shown in. */
export function PreviewFrame({ url, t }: { url: string; t: PreviewText }) {
  return (
    <div className="space-y-3">
      <iframe
        key={url}
        src={url}
        title={t.title}
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
        referrerPolicy="no-referrer"
        className="h-[65dvh] min-h-80 w-full rounded-control border border-line-strong bg-[#fff]"
      />
      <ButtonLink href={url} external icon="external" variant="secondary" full>{t.newTab}</ButtonLink>
      <p className="text-sm text-dim">{t.hint}</p>
    </div>
  );
}

/** Asks for a private address first. The site then opens below the button. */
export function PreviewButton({ path, body, t, small, label }: { path: string; body?: { versionId: string }; t: PreviewText; small?: boolean; label?: string }) {
  const { text, toast } = useUi();
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');

  async function open() {
    if (url) return setUrl('');
    setBusy(true);
    const result = await callApi<{ url: string }>(path, { body, texts: text });
    setBusy(false);
    if (result.ok) setUrl(result.data.url);
    else toast(result.problem.message, 'error');
  }

  return (
    <>
      <Button variant="secondary" icon={url ? 'x' : 'eye'} small={small} full={!small} busy={busy} disabled={!hydrated} aria-expanded={url !== ''} aria-label={label} onClick={open}>{url ? text.close : t.open}</Button>
      {url && <div className="basis-full"><PreviewFrame url={url} t={t} /></div>}
    </>
  );
}
