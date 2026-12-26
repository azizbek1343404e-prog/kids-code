import { z } from 'zod';
import { MAX_SOM } from '@/lib/money';
import { MIN_CHECK_ORDERS } from './check';
import { ACCOUNT_FIELD, ORDER_ID } from './links';
import { CARDS, type Card } from './types';

const provider = z.enum(['payme', 'click']);

/** Whole so'm from a form field; spaces between thousands are fine. */
const somField = z
  .union([z.string(), z.number()], 'LAB_AMOUNT')
  .transform((value) => (/^\d+$/.test(String(value).replace(/[\s\u00a0]/g, '')) ? Number(String(value).replace(/[\s\u00a0]/g, '')) : Number.NaN))
  .refine((som) => som >= 1 && som <= MAX_SOM, 'LAB_AMOUNT');

const urlField = z.string('URL_INVALID').trim().max(500, 'URL_INVALID').optional();

export const serverSchema = z.object({
  mode: z.enum(['sample', 'own']),
  /** One address for everything, or three separate ones when it is empty. */
  baseUrl: urlField,
  paymeUrl: urlField,
  clickPrepareUrl: urlField,
  clickCompleteUrl: urlField,
  accountField: z.string('LAB_ACCOUNT_FIELD').trim().regex(ACCOUNT_FIELD, 'LAB_ACCOUNT_FIELD').optional(),
});
export type ServerInput = z.infer<typeof serverSchema>;

const ordersField = z
  .string('LAB_CHECK_ORDERS')
  .transform((text) => [...new Set(text.split(/[\s,;]+/).filter(Boolean))])
  .refine((list) => list.length >= MIN_CHECK_ORDERS && list.length <= 10 && list.every((id) => ORDER_ID.test(id)), 'LAB_CHECK_ORDERS');

export const checkSchema = z.discriminatedUnion('checkMode', [
  z.object({ provider, checkMode: z.literal('auto') }),
  z.object({ provider, checkMode: z.literal('manual'), checkOrders: ordersField, checkPrice: somField }),
]);
export type CheckRequest = z.infer<typeof checkSchema>;

export const newPaymentSchema = z.object({
  provider,
  orderId: z.string('LAB_ORDER_ID').trim().regex(ORDER_ID, 'LAB_ORDER_ID'),
  amount: somField,
});

export const paySchema = z.object({ provider, link: z.string('LAB_BAD_LINK').min(1, 'LAB_BAD_LINK').max(2000, 'LAB_BAD_LINK'), card: z.enum(CARDS as [Card, ...Card[]]) });
