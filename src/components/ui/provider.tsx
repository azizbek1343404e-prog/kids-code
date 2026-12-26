'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { cx } from './cx';
import { Icon } from './icon';

/** Shared short texts for interactive components (src/locales/<locale>/common.ts, `ui`). */
export type UiText = {
  network: string;
  unexpected: string;
  copy: string;
  copied: string;
  copyFailed: string;
  show: string;
  hide: string;
  cancel: string;
  close: string;
  loading: string;
};

type Toast = { id: number; text: string; tone: 'success' | 'error' };
type Ui = { text: UiText; toast: (text: string, tone?: Toast['tone']) => void };

const UiContext = createContext<Ui | null>(null);

export function useUi(): Ui {
  const value = useContext(UiContext);
  if (!value) throw new Error('UiProvider is missing');
  return value;
}

const noSubscription = () => () => {};

/** False in the server HTML and until React has taken over the page. */
export const useHydrated = (): boolean => useSyncExternalStore(noSubscription, () => true, () => false);

export function UiProvider({ text, children }: { text: UiText; children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const remove = useCallback((id: number) => setToasts((list) => list.filter((item) => item.id !== id)), []);
  const toast = useCallback<Ui['toast']>(
    (message, tone = 'success') => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, text: message, tone }]);
      setTimeout(() => remove(id), tone === 'error' ? 8000 : 4000);
    },
    [remove],
  );
  const value = useMemo(() => ({ text, toast }), [text, toast]);

  return (
    <UiContext value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {toasts.map((item) => (
          <div key={item.id} className="glass-solid pointer-events-auto flex w-full max-w-sm animate-step items-center gap-3 py-2 pr-2 pl-4">
            <Icon name={item.tone === 'error' ? 'alert' : 'check'} className={cx('size-5', item.tone === 'error' ? 'text-red' : 'text-green')} />
            <p className="min-w-0 flex-1">{item.text}</p>
            <button type="button" onClick={() => remove(item.id)} aria-label={text.close} className="grid size-11 place-items-center rounded-control text-muted hover:text-text">
              <Icon name="x" />
            </button>
          </div>
        ))}
      </div>
    </UiContext>
  );
}
