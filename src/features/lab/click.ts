import { createHash } from 'node:crypto';
import { formatSignTime } from '@/lib/time';
import { parseJson } from './payme';
import type { AuthKind, Got, LabCall, LabReply, ShopAccount } from './types';

/**
 * Click style SHOP-API: two form requests, Prepare (action 0) and Complete (action 1), signed with md5.
 * Where each fact comes from is written in PROGRESS.md, "Payment facts".
 */

export type ClickFields = Record<string, string>;

/** md5 is what the protocol asks for. It is a signature with a shared secret, not password storage. */
export function clickSign(fields: ClickFields, secret: string): string {
  const { click_trans_id = '', service_id = '', merchant_trans_id = '', merchant_prepare_id = '', amount = '', action = '', sign_time = '' } = fields;
  const prepareId = action === '1' ? merchant_prepare_id : '';
  return createHash('md5').update(`${click_trans_id}${service_id}${secret}${merchant_trans_id}${prepareId}${amount}${action}${sign_time}`).digest('hex');
}

export type ClickRequest = {
  transId: string;
  docId: string;
  orderId: string;
  /** Exactly as it should be sent: "1000", "1000.00". The signature covers the text, not the number. */
  amount: string;
  action: '0' | '1' | (string & {});
  prepareId?: string;
  /** Negative when the money could not be taken. */
  error?: number;
  errorNote?: string;
};

export function clickCall(account: ShopAccount, request: ClickRequest, { auth = 'valid', now = new Date() }: { auth?: AuthKind; now?: Date } = {}): LabCall {
  const isComplete = request.action === '1';
  const fields: ClickFields = {
    click_trans_id: request.transId,
    service_id: String(account.clickServiceId),
    click_paydoc_id: request.docId,
    merchant_trans_id: request.orderId,
    ...(isComplete && { merchant_prepare_id: request.prepareId ?? '' }),
    amount: request.amount,
    action: request.action,
    error: String(request.error ?? 0),
    error_note: request.errorNote ?? 'Success',
    sign_time: formatSignTime(now),
  };
  fields.sign_string = clickSign(fields, auth === 'valid' ? account.clickSecret : `${account.clickSecret}x`);
  return {
    provider: 'click',
    operation: isComplete ? 'Complete' : 'Prepare',
    auth,
    url: isComplete ? account.clickCompleteUrl : account.clickPrepareUrl,
    headers: { 'content-type': 'application/x-www-form-urlencoded; charset=utf-8' },
    body: new URLSearchParams(fields).toString(),
  };
}

/** Repeats an old request with a signature that fits the current secret. */
export function resign(body: string, secret: string): string {
  const fields = Object.fromEntries(new URLSearchParams(body));
  fields.sign_string = clickSign(fields, secret);
  return new URLSearchParams(fields).toString();
}

export type ClickReply = { error: number; note: string; fields: Record<string, unknown> } | { got: Got };

export function readClick(reply: LabReply): ClickReply {
  const parsed = parseJson(reply);
  if ('got' in parsed) return parsed;
  const raw = parsed.json.error;
  // The official Django sample sends the code as text, the PHP one as a number. Both are fine.
  const error = typeof raw === 'number' ? raw : typeof raw === 'string' && /^-?\d+$/.test(raw.trim()) ? Number(raw) : Number.NaN;
  if (!Number.isInteger(error)) return { got: { is: 'no_error_field' } };
  return { error, note: String(parsed.json.error_note ?? '').slice(0, 200), fields: parsed.json };
}

/** Returns null when the shop answered with exactly this code. */
export function wantCode(reply: ClickReply, code: number): Got | null {
  if ('got' in reply) return reply.got;
  if (reply.error === code) return null;
  if (reply.error === 0) return { is: 'result' };
  return { is: 'error', values: { code: reply.error, message: reply.note } };
}

/** A successful answer must repeat the numbers it belongs to. */
export function wantEcho(reply: ClickReply, request: Pick<ClickRequest, 'transId' | 'orderId'>): Got | null {
  const wrongCode = wantCode(reply, 0);
  if (wrongCode || 'got' in reply) return wrongCode;
  for (const [field, expected] of [['click_trans_id', request.transId], ['merchant_trans_id', request.orderId]] as const) {
    const value = reply.fields[field];
    if (value === undefined || value === null) return { is: 'missing', values: { field } };
    if (String(value) !== expected) return { is: 'field', values: { field, value: String(value).slice(0, 60), expected } };
  }
  return null;
}

/** The shop's own number for the payment, needed for Complete. */
export function prepareIdOf(reply: ClickReply): string {
  const value = 'got' in reply ? undefined : reply.fields.merchant_prepare_id;
  return (typeof value === 'string' || typeof value === 'number') && value !== '' ? String(value) : '';
}

/** 100000 tiyin -> "1000.00" */
export const clickAmount = (tiyin: number): string => (tiyin / 100).toFixed(2);
