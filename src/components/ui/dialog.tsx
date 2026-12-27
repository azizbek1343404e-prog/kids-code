'use client';

import { useId, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { callApi } from '@/lib/api-client';
import { Button } from './button';
import type { IconName } from './icon';
import { useHydrated, useUi } from './provider';

type Look = { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: IconName; full?: boolean; small?: boolean };

/** A button that opens a native dialog. The browser handles focus, Escape and the backdrop. */
export function DialogButton({ label, title, children, variant = 'secondary', icon, full, small }: Look & { label: string; title: string; children: (close: () => void) => ReactNode }) {
  const id = useId();
  const dialogId = `${id}-dialog`;
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const dialog = () => document.getElementById(dialogId) as HTMLDialogElement | null;
  const close = () => dialog()?.close();
  return (
    <>
      <Button
        variant={variant}
        icon={icon}
        full={full}
        small={small}
        disabled={!hydrated}
        onClick={() => {
          setOpen(true);
          dialog()?.showModal();
        }}
      >
        {label}
      </Button>
      <dialog
        id={dialogId}
        aria-labelledby={id}
        onClose={() => setOpen(false)}
        onClick={(event) => event.target === event.currentTarget && close()}
        className="glass-solid m-auto w-[calc(100%-2rem)] max-w-md p-0 text-text"
      >
        <div className="space-y-4 p-5 sm:p-6">
          <h2 id={id} className="text-xl">{title}</h2>
          {open && children(close)}
        </div>
      </dialog>
    </>
  );
}

type ActionProps = Look & {
  label: string;
  path: string;
  method?: 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Asks before doing something that cannot be undone. */
  confirm?: { title: string; text: string; action: string };
  doneText?: string;
  /** Where to go afterwards. By default the page refreshes its data. */
  goTo?: string;
  /** For components that keep a copy of the data. */
  onDone?: () => void;
};

/** One button, one API call. */
export function ActionButton({ label, path, method, body, confirm, doneText, goTo, onDone, ...look }: ActionProps) {
  const router = useRouter();
  const { text, toast } = useUi();
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);

  async function run(close?: () => void) {
    setBusy(true);
    const result = await callApi(path, { method, body, texts: text });
    setBusy(false);
    close?.();
    if (!result.ok) {
      toast(result.problem.message, 'error');
      return;
    }
    if (doneText) toast(doneText);
    onDone?.();
    if (goTo) router.push(goTo);
    router.refresh();
  }

  if (!confirm) {
    return <Button {...look} variant={look.variant ?? 'secondary'} busy={busy} disabled={!hydrated} onClick={() => run()}>{label}</Button>;
  }
  return (
    <DialogButton {...look} label={label} title={confirm.title}>
      {(close) => (
        <>
          <p className="text-muted">{confirm.text}</p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close}>{text.cancel}</Button>
            <Button variant={look.variant === 'danger' ? 'danger' : 'primary'} busy={busy} onClick={() => run(close)}>{confirm.action}</Button>
          </div>
        </>
      )}
    </DialogButton>
  );
}
