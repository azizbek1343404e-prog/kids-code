import type { AuthKind, Got, LabCall, LabReply, ShopAccount } from './types';

/**
 * Payme style Merchant API: JSON-RPC 2.0 over POST with Basic auth, amounts in tiyin.
 * Where each fact comes from is written in PROGRESS.md, "Payment facts".
 */

export const PAYME_LIFETIME_MS = 12 * 60 * 60 * 1000;

export const PAYME_REASON = { cardError: 2, executionError: 3, timeout: 4, refund: 5 } as const;

export type PaymeMethod = 'CheckPerformTransaction' | 'CreateTransaction' | 'PerformTransaction' | 'CancelTransaction' | 'CheckTransaction' | 'GetStatement';

export const paymeAuthHeader = (key: string): string => `Basic ${Buffer.from(`Paycom:${key}`).toString('base64')}`;

export function paymeAuth(account: ShopAccount, auth: AuthKind): Record<string, string> {
  if (auth === 'none') return {};
  return { authorization: paymeAuthHeader(auth === 'valid' ? account.paymeKey : `${account.paymeKey.slice(0, 5)}notogri-kalit`) };
}

let requestId = 0;

type CallOptions = { auth?: AuthKind; /** Sent instead of a proper request. */ rawBody?: string };

export function paymeCall(account: ShopAccount, method: PaymeMethod | (string & {}), params: Record<string, unknown>, { auth = 'valid', rawBody }: CallOptions = {}): LabCall {
  requestId = (requestId + 1) % 1_000_000;
  return {
    provider: 'payme',
    operation: method,
    auth,
    url: account.paymeUrl,
    headers: { 'content-type': 'application/json; charset=utf-8', ...paymeAuth(account, auth) },
    body: rawBody ?? JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }),
  };
}

export type PaymeReply = { result: Record<string, unknown> } | { error: { code: number; message: string } } | { got: Got };

/** Messages may be plain text or one text per language. */
function messageText(message: unknown): string {
  if (typeof message === 'string') return message;
  if (message && typeof message === 'object') {
    const { uz, ru, en } = message as Record<string, unknown>;
    const text = [uz, ru, en].find((item) => typeof item === 'string');
    if (typeof text === 'string') return text;
  }
  return '';
}

export function parseJson(reply: LabReply): { json: Record<string, unknown> } | { got: Got } {
  if (reply.problem) return { got: { is: 'problem', problem: reply.problem } };
  if (reply.status !== 200) return { got: { is: 'http', values: { status: reply.status } } };
  try {
    const json: unknown = JSON.parse(reply.body.replace(/^\uFEFF/, ''));
    if (json && typeof json === 'object' && !Array.isArray(json)) return { json: json as Record<string, unknown> };
  } catch {
    // Handled below: anything that is not a JSON object is the same mistake for a beginner.
  }
  return { got: { is: 'not_json' } };
}

export function readPayme(reply: LabReply): PaymeReply {
  const parsed = parseJson(reply);
  if ('got' in parsed) return parsed;
  const { result, error } = parsed.json;
  if (error && typeof error === 'object') {
    const { code, message } = error as { code?: unknown; message?: unknown };
    if (typeof code !== 'number' || !Number.isInteger(code)) return { got: { is: 'missing', values: { field: 'error.code' } } };
    return { error: { code, message: messageText(message).slice(0, 200) } };
  }
  if (result && typeof result === 'object' && !Array.isArray(result)) return { result: result as Record<string, unknown> };
  return { got: { is: 'no_result' } };
}

const errorGot = (error: { code: number; message: string }): Got => ({ is: 'error', values: { code: error.code, message: error.message } });

/** Returns null when the answer is an accepted error code. */
export function wantError(reply: PaymeReply, accepted: (code: number) => boolean): Got | null {
  if ('got' in reply) return reply.got;
  if ('result' in reply) return { is: 'result' };
  return accepted(reply.error.code) ? null : errorGot(reply.error);
}

export type Shape = Record<string, 'time' | 'id' | { is: string | number | boolean | null }>;

/** Returns null when `result` has every field with the right value. */
export function wantResult(reply: PaymeReply, shape: Shape): Got | null {
  if ('got' in reply) return reply.got;
  if ('error' in reply) return errorGot(reply.error);
  for (const [field, rule] of Object.entries(shape)) {
    const value = reply.result[field];
    if (typeof rule === 'object') {
      if ((value ?? null) !== rule.is) {
        if (value === undefined) return { is: 'missing', values: { field } };
        return { is: 'field', values: { field, value: JSON.stringify(value).slice(0, 60), expected: String(rule.is) } };
      }
    } else if (rule === 'time' ? !(Number.isInteger(value) && Number(value) > 1_000_000_000_000) : !((typeof value === 'string' && value !== '') || typeof value === 'number')) {
      return { is: 'missing', values: { field } };
    }
  }
  return null;
}

export const isAccountError = (code: number): boolean => code <= -31050 && code >= -31099;
