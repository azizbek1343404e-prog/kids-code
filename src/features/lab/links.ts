import { MAX_SOM, TIYIN } from '@/lib/money';
import type { Provider } from './types';

/**
 * Payment links have the same shape as the real ones, so later only the base address changes.
 * Payme style: /pay/payme/<base64 of "m=…;ac.order_id=…;a=…;l=uz;c=…">, amount in tiyin.
 * Click style: /pay/click?service_id=…&merchant_id=…&amount=…&transaction_param=…&return_url=…, amount in so'm.
 */

export const ORDER_ID = /^[A-Za-z0-9_\-.:]{1,64}$/;
export const ACCOUNT_FIELD = /^[A-Za-z0-9_]{1,32}$/;
const MAX_RETURN_URL = 500;

type LinkAccount = { merchantId: string; accountField: string; clickServiceId: number; clickMerchantId: number };
type Order = { orderId: string; amount: number; returnUrl?: string };

export function paymeLink(base: string, account: LinkAccount, { orderId, amount, returnUrl }: Order): string {
  const params = [`m=${account.merchantId}`, `ac.${account.accountField}=${orderId}`, `a=${amount}`, 'l=uz', ...(returnUrl ? [`c=${returnUrl}`] : [])];
  return `${base}/pay/payme/${Buffer.from(params.join(';')).toString('base64')}`;
}

export function clickLink(base: string, account: LinkAccount, { orderId, amount, returnUrl }: Order): string {
  const query = new URLSearchParams({
    service_id: String(account.clickServiceId),
    merchant_id: String(account.clickMerchantId),
    amount: (amount / TIYIN).toFixed(2),
    transaction_param: orderId,
    ...(returnUrl && { return_url: returnUrl }),
  });
  return `${base}/pay/click?${query}`;
}

export const paymentLink = (provider: Provider, base: string, account: LinkAccount, order: Order): string => (provider === 'payme' ? paymeLink : clickLink)(base, account, order);

/** What a payment link asks for. `shop` identifies the lab account: merchant id or service id. */
export type ParsedLink = { shop: string; clickMerchantId?: string; account: Record<string, string>; amount: number; returnUrl: string };
export type LinkProblem = 'format' | 'merchant' | 'account' | 'transaction_param' | 'amount' | 'amount_click';
export type LinkResult = { link: ParsedLink } | { problem: LinkProblem };

/** Only a web address may be offered as "back to the shop": no javascript: or app links. */
function safeReturnUrl(raw: string | undefined): string {
  if (!raw || raw.length > MAX_RETURN_URL || !URL.canParse(raw)) return '';
  const url = new URL(raw);
  return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : '';
}

const isAmount = (tiyin: number): boolean => Number.isSafeInteger(tiyin) && tiyin >= 1 && tiyin <= MAX_SOM * TIYIN;

export function parsePaymeLink(encoded: string): LinkResult {
  // Accepts both base64 alphabets, with or without the padding at the end.
  if (!/^[A-Za-z0-9+/_-]+=*$/.test(encoded) || encoded.length > 2000) return { problem: 'format' };
  const text = Buffer.from(encoded, 'base64').toString('utf8');
  const params = new Map(
    text.split(';').flatMap((part) => {
      const at = part.indexOf('=');
      return at > 0 ? [[part.slice(0, at).trim(), part.slice(at + 1).trim()] as const] : [];
    }),
  );
  if (params.size === 0 || text.includes('\uFFFD')) return { problem: 'format' };
  const shop = params.get('m') ?? '';
  if (!/^[a-f0-9]{24}$/.test(shop)) return { problem: 'merchant' };
  const account = Object.fromEntries([...params].filter(([name]) => name.startsWith('ac.')).map(([name, value]) => [name.slice(3), value]));
  if (Object.keys(account).length === 0 || Object.entries(account).some(([name, value]) => !ACCOUNT_FIELD.test(name) || !ORDER_ID.test(value))) return { problem: 'account' };
  const amount = /^\d{1,12}$/.test(params.get('a') ?? '') ? Number(params.get('a')) : Number.NaN;
  if (!isAmount(amount)) return { problem: 'amount' };
  return { link: { shop, account, amount, returnUrl: safeReturnUrl(params.get('c')) } };
}

export function parseClickLink(query: string): LinkResult {
  if (query.length > 2000) return { problem: 'format' };
  const params = new URLSearchParams(query);
  const shop = params.get('service_id') ?? '';
  const clickMerchantId = params.get('merchant_id') ?? '';
  if (!/^\d{1,9}$/.test(shop) || !/^\d{1,9}$/.test(clickMerchantId)) return { problem: 'merchant' };
  const orderId = params.get('transaction_param') ?? '';
  if (!ORDER_ID.test(orderId)) return { problem: 'transaction_param' };
  const text = params.get('amount') ?? '';
  const amount = /^\d{1,10}(\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * TIYIN) : Number.NaN;
  if (!isAmount(amount)) return { problem: 'amount_click' };
  return { link: { shop, clickMerchantId, account: { order: orderId }, amount, returnUrl: safeReturnUrl(params.get('return_url') ?? undefined) } };
}
