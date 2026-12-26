'use client';

import { useState } from 'react';
import { cx } from './cx';
import { Button } from './button';
import { Icon } from './icon';
import { useHydrated, useUi } from './provider';

/** Works on http addresses too, where the modern clipboard is not available. */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    return done;
  }
}

export function CopyButton({ value, label, small = true, variant = 'secondary' }: { value: string; label?: string; small?: boolean; variant?: 'primary' | 'secondary' }) {
  const { text, toast } = useUi();
  const hydrated = useHydrated();
  const [done, setDone] = useState(false);
  return (
    <Button
      variant={variant}
      small={small}
      icon={done ? 'check' : 'copy'}
      disabled={!hydrated}
      onClick={async () => {
        if (!(await copyText(value))) return toast(text.copyFailed, 'error');
        setDone(true);
        toast(text.copied);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {label ?? text.copy}
    </Button>
  );
}

/** A value such as a key or a command: readable, selectable, one tap to copy, hidden when it is secret. */
export function CopyValue({ label, value, secret }: { label?: string; value: string; secret?: boolean }) {
  const { text, toast } = useUi();
  const [visible, setVisible] = useState(!secret);
  const hydrated = useHydrated();
  return (
    <div className="space-y-1.5">
      {label && <p className="text-sm text-dim">{label}</p>}
      <div className="flex items-stretch gap-2">
        <code className="control flex min-w-0 flex-1 items-center font-mono text-sm break-all" data-value={value}>
          {visible ? value : `${value.slice(0, 5)}${'•'.repeat(8)}`}
        </code>
        {secret && (
          <button type="button" disabled={!hydrated} aria-pressed={visible} aria-label={`${visible ? text.hide : text.show}: ${label}`} onClick={() => setVisible(!visible)} className="grid min-h-12 w-12 shrink-0 place-items-center rounded-control border border-line-strong text-muted hover:text-text">
            <Icon name={visible ? 'x' : 'eye'} />
          </button>
        )}
        <button
          type="button"
          disabled={!hydrated}
          aria-label={`${text.copy}: ${label ?? value}`}
          onClick={async () => ((await copyText(value)) ? toast(text.copied) : toast(text.copyFailed, 'error'))}
          className="grid min-h-12 w-12 shrink-0 place-items-center rounded-control border border-line-strong text-muted hover:text-text"
        >
          <Icon name="copy" />
        </button>
      </div>
    </div>
  );
}

/** Code with a copy button. Long lines scroll inside the block, never the page. */
export function CodeBlock({ code, title, className, copyLabel }: { code: string; title?: string; className?: string; copyLabel?: string }) {
  return (
    <figure className="overflow-hidden rounded-control border border-line bg-[#05080c]">
      <div className="flex min-h-13 items-center justify-between gap-3 border-b border-line py-1 pr-1 pl-4">
        <figcaption className="min-w-0 truncate font-mono text-sm text-dim">{title}</figcaption>
        <CopyButton value={code} label={copyLabel} />
      </div>
      <pre tabIndex={0} aria-label={title} className={cx('scroll-x p-4 font-mono text-[0.85rem] leading-relaxed', className)}><code>{code}</code></pre>
    </figure>
  );
}
