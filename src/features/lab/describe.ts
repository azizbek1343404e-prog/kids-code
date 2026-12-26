import 'server-only';
import { format, getMessages } from '@/lib/i18n';
import type { CheckoutStep } from './checkout';
import { isAccountError } from './payme';
import type { Got, Provider } from './types';

/** What an error code means, in the reader's language. */
export function meaningOf(provider: Provider, code: number): string {
  const { meanings } = getMessages().lab;
  if (provider === 'payme' && isAccountError(code)) return meanings.account;
  return (meanings[provider] as Record<string, string>)[String(code)] ?? meanings.unknown;
}

/** Turns the finding of the checker into a sentence. */
export function describeGot(provider: Provider, got: Got): string {
  const { got: texts, problems } = getMessages().lab;
  if (got.is === 'problem') return problems[got.problem ?? 'CONNECT_FAILED'];
  const values = got.values ?? {};
  return format(texts[got.is], { ...values, ...(got.is === 'error' && { meaning: meaningOf(provider, Number(values.code)) }) });
}

export type StepView = { title: string; ok: boolean; problem?: string };

export function describeSteps(provider: Provider, steps: CheckoutStep[]): StepView[] {
  const titles = getMessages().lab.checkout.steps as Record<string, string>;
  return steps.map(({ operation, got }) => ({
    title: titles[operation] ?? operation,
    ok: got === null,
    // The method name helps to find the place in the code.
    ...(got && { problem: `${operation}: ${describeGot(provider, got)}` }),
  }));
}
