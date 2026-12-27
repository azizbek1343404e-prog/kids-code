import type { Provider as PaymentStyle } from '@/features/lab/types';

/** Where a ready lesson stands. Stored with the mentor's message, so "show me the code" is understood later. */
export type LessonState = { id: string; step: 1 | 2 | 3; name?: string; line?: number; log?: string };

/** One request from the Payment Lab log, with everything the lab knows about it. */
export type LogFacts = {
  id: string;
  provider: PaymentStyle;
  operation: string;
  time: string;
  kind: 'fine' | 'problem' | 'http' | 'body';
  /** What the lab found, what it expected, why it matters and how to fix it. Empty when it does not know. */
  finding: string;
  expect: string;
  why: string;
  fix: string;
  /** Key of the lesson with sample code. */
  lesson: string;
  request: string;
  response: string;
};

/** Personal things and keys are already hidden in every text of a request. */
export type MentorRequest = {
  question: string;
  history: { role: 'user' | 'mentor'; text: string }[];
  notes: string;
  log: LogFacts | null;
  /** True when the reader pointed at this entry, false when it is just the newest failed one. */
  logChosen: boolean;
  state: LessonState | null;
};

export type MentorAnswer = { text: string; state: LessonState | null; microUsd: number };

/**
 * Whoever answers. To add another service, write one more file with this shape and choose it in `service.ts`.
 * Limits, safety checks and storage are outside, so a provider only turns a request into a text.
 */
export interface MentorProvider {
  readonly name: 'demo' | 'anthropic';
  /** The most this request can cost, in millionths of a dollar. It is set aside before the request is sent. */
  worstCase(request: MentorRequest): number;
  answer(request: MentorRequest): Promise<MentorAnswer>;
}
