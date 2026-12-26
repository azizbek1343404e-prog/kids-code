'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { cx } from '@/components/ui/cx';
import { Icon } from '@/components/ui/icon';
import { useHydrated, useUi } from '@/components/ui/provider';
import { callApi } from '@/lib/api-client';
import type { Messages } from '@/lib/i18n';
import type { StepView } from './describe';

type CheckoutText = Messages['lab']['checkout'];
type Result = { id: string; status: string; steps: StepView[] };

type Props = {
  provider: string;
  link: string;
  cards: { value: string; title: string; text: string }[];
  t: Pick<CheckoutText, 'cards' | 'noCard' | 'submit' | 'busy' | 'results' | 'retry' | 'again'> & { stepsTitle: string };
  back?: { href: string; label: string; note?: string };
  log?: { href: string; label: string };
};

/** Which message fits the end of a payment. A server mistake is not the same as a refused card. */
function endingOf({ status, steps }: Result): keyof CheckoutText['results'] {
  if (status === 'created') return 'unfinished';
  if (steps.some((step) => !step.ok)) return 'problem';
  return status === 'paid' || status === 'cancelled' || status === 'expired' ? status : 'failed';
}

export function CheckoutForm({ provider, link, cards, t, back, log }: Props) {
  const { text, toast } = useUi();
  const hydrated = useHydrated();
  const [card, setCard] = useState(cards[0]?.value ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // The result replaces the form, so the reader is taken to it.
  useEffect(() => {
    if (result) heading.current?.focus();
  }, [result]);

  async function send(path: string, body?: unknown) {
    setBusy(true);
    const answer = await callApi<Result>(path, { method: 'POST', body, texts: text });
    setBusy(false);
    if (answer.ok) setResult(answer.data);
    else toast(answer.problem.message, 'error');
  }

  if (result) {
    const ending = endingOf(result);
    const good = ending === 'paid';
    const wrong = ending === 'problem' || ending === 'unfinished';
    return (
      <section aria-labelledby="result-title" className="glass space-y-6 p-5 sm:p-6" data-status={result.status}>
        <div className="flex items-start gap-3.5">
          <span className={cx('grid size-12 shrink-0 place-items-center rounded-full', good ? 'bg-lime text-ink' : wrong ? 'bg-red/15 text-red' : 'bg-amber/15 text-amber')}>
            <Icon name={good ? 'check' : wrong ? 'alert' : 'info'} className="size-6" />
          </span>
          <div className="space-y-1">
            <h2 id="result-title" ref={heading} tabIndex={-1} className="text-xl outline-none">{t.results[ending].title}</h2>
            <p className="text-muted">{t.results[ending].text}</p>
          </div>
        </div>
        <div className="space-y-3">
          <h3 className="font-sans text-sm font-medium text-dim">{t.stepsTitle}</h3>
          <ol className="space-y-3">
            {result.steps.map((step, index) => (
              <li key={index} className="flex animate-step items-start gap-3" style={{ animationDelay: `${index * 0.35}s` }}>
                <span className={cx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border', step.ok ? 'border-cyan/60 bg-cyan/12 text-cyan' : 'border-red/60 bg-red/12 text-red')}>
                  <Icon name={step.ok ? 'check' : 'x'} className="size-4" />
                </span>
                <div className="min-w-0">
                  <p>{step.title}</p>
                  {step.problem && <p className="text-sm text-red">{step.problem}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-3">
          {ending === 'unfinished' && <Button full icon="refresh" busy={busy} onClick={() => send(`/api/pay/${result.id}/retry`)}>{t.retry}</Button>}
          {back && (
            <div className="space-y-1.5 text-center">
              {/* A plain link: the address may belong to another site. */}
              <ButtonLink href={back.href} variant={wrong ? 'secondary' : 'primary'} full prefetch={false} rel="noopener noreferrer">{back.label}</ButtonLink>
              {back.note && <p className="text-sm break-all text-dim">{back.note}</p>}
            </div>
          )}
          {!good && ending !== 'unfinished' && <Button variant="secondary" full onClick={() => setResult(null)}>{t.again}</Button>}
          {log && <ButtonLink href={wrong ? `${log.href}&filter=errors` : log.href} variant="ghost" full icon="list">{log.label}</ButtonLink>}
        </div>
      </section>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void send('/api/pay', { provider, link, card });
      }}
      className="space-y-5"
    >
      <fieldset className="space-y-2.5">
        <legend className="mb-2.5 font-medium">{t.cards}</legend>
        {cards.map((item) => (
          <label key={item.value} className="flex min-h-16 cursor-pointer items-center gap-3.5 rounded-control border border-line-strong bg-glass px-4 py-3 has-checked:border-lime has-checked:bg-lime/10 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-lime">
            <input type="radio" name="card" value={item.value} checked={card === item.value} onChange={() => setCard(item.value)} className="size-5 shrink-0 accent-lime outline-none" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{item.title}</span>
              <span className="block text-sm text-muted">{item.text}</span>
            </span>
            <Icon name="card" className="size-6 text-dim" />
          </label>
        ))}
      </fieldset>
      <p className="flex gap-2.5 text-sm text-muted"><Icon name="shield" className="mt-0.5 size-4 text-cyan" />{t.noCard}</p>
      <Button type="submit" full busy={busy} disabled={!hydrated}>{t.submit}</Button>
      <p role="status" className="text-center text-muted empty:hidden">{busy ? t.busy : ''}</p>
    </form>
  );
}
