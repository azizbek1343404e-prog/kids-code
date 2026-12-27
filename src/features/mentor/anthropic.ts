import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { env } from '@/config/env';
import { getMessages } from '@/lib/i18n';
import { uzbekLetters } from '@/lib/typography';
import { mapOutsideCode } from './format';
import { costOf, highestCost } from './prices';
import { SYSTEM_PROMPT } from './prompt';
import type { LogFacts, MentorProvider, MentorRequest } from './provider';

const MAX_OUTPUT = 4000; // the model's own thinking counts too
const TIMEOUT_MS = 45_000;
/** Older messages are only there for the thread of the conversation. */
const MAX_OLD_MESSAGE = 1200;

/** Haiku 4.5 and Sonnet 4.5 refuse this setting. */
const hasEffort = (model: string): boolean => !/^claude-(?:haiku|sonnet)-4-5/.test(model);

const document = (title: string, data: string): Anthropic.DocumentBlockParam => ({ type: 'document', title, source: { type: 'text', media_type: 'text/plain', data } });

const describeLog = (log: LogFacts): string =>
  [
    `Operation: ${log.operation}, ${log.provider === 'payme' ? 'Payme' : 'Click'} style, sent at ${log.time}`,
    `Request to the reader's server:\n${log.request}`,
    `Answer of the reader's server:\n${log.response || 'none'}`,
    log.kind === 'fine' ? 'The lab accepted this answer.' : `The lab did not accept this answer. ${log.finding}`,
    log.expect && `Expected: ${log.expect}`,
    log.fix && `Known way to fix it: ${log.fix}`,
  ].filter(Boolean).join('\n\n');

function toParams({ question, history, notes, log }: MentorRequest, model: string): Anthropic.MessageCreateParamsNonStreaming {
  const old = history.map(({ role, text }) => ({ role: role === 'user' ? ('user' as const) : ('assistant' as const), content: text.slice(0, MAX_OLD_MESSAGE) }));
  // A conversation has to begin with the reader.
  while (old[0]?.role === 'assistant') old.shift();
  return {
    model,
    max_tokens: MAX_OUTPUT,
    ...(hasEffort(model) && { output_config: { effort: 'low' } }),
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [
      ...old,
      {
        role: 'user',
        content: [
          ...(notes ? [document('Project notes', notes)] : []),
          ...(log ? [document('Payment Lab log', describeLog(log))] : []),
          { type: 'text', text: question },
        ],
      },
    ],
  };
}

export const anthropicMentor: MentorProvider = {
  name: 'anthropic',

  worstCase(request) {
    const model = env().MENTOR_MODEL;
    return highestCost(model, Buffer.byteLength(JSON.stringify(toParams(request, model))), MAX_OUTPUT);
  },

  async answer(request) {
    const { ANTHROPIC_API_KEY: apiKey, MENTOR_MODEL: model } = env();
    // One attempt: every further one costs money and time, and the sample mentor is always there instead.
    const client = new Anthropic({ apiKey, authToken: null, timeout: TIMEOUT_MS, maxRetries: 0 });
    const { content, stop_reason, usage } = await client.messages.create(toParams(request, model));
    const microUsd = costOf(model, {
      input: usage.input_tokens,
      cacheWrite: usage.cache_creation_input_tokens ?? 0,
      cacheRead: usage.cache_read_input_tokens ?? 0,
      output: usage.output_tokens,
    });
    const { declined, cut } = getMessages().mentor.outside;
    if (stop_reason === 'refusal') return { text: declined, state: null, microUsd };
    const text = content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n\n').trim();
    const answer = mapOutsideCode(text, uzbekLetters);
    return { text: stop_reason === 'max_tokens' ? [answer, cut].filter(Boolean).join('\n\n') : answer, state: null, microUsd };
  },
};

/** Codes of connections that were never made, so nothing can have been charged. */
const NOT_REACHED = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT'];

/** True when a failed request certainly cost nothing: it was refused with an error, or never arrived. */
export function wasFree(error: unknown): boolean {
  if (error instanceof Anthropic.APIConnectionTimeoutError) return false;
  if (error instanceof Anthropic.APIConnectionError) {
    for (let cause: unknown = error.cause; cause instanceof Error; cause = cause.cause) {
      if (NOT_REACHED.includes((cause as NodeJS.ErrnoException).code ?? '')) return true;
    }
    return false;
  }
  return error instanceof Anthropic.APIError && error.status !== undefined;
}

/** For the server log: what went wrong, without the question, the key or the answer. */
export const describeFailure = (error: unknown): string =>
  error instanceof Anthropic.APIError ? `${error.name} ${error.status ?? ''} ${error.requestID ?? ''}`.trim() : error instanceof Error ? error.name : 'unknown';
