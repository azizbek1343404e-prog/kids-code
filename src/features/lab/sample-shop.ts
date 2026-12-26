import { safeEqual } from '@/lib/crypto';
import { getMessages } from '@/lib/i18n';
import { DAY } from '@/lib/time';
import { clickSign } from './click';
import { PAYME_LIFETIME_MS, PAYME_REASON, paymeAuthHeader } from './payme';
import type { LabCall, Provider, ShopAccount } from './types';

/**
 * A correct shop server that lives inside the platform. A beginner with only a phone can see a whole
 * payment before writing any code. It follows the same rules as the code in examples/.
 */

/** Orders with this beginning exist by themselves, so the automatic check needs no preparation. */
export const TEST_ORDER_PREFIX = 'KC-TEST-';
export const TEST_ORDER_AMOUNT = 100_000; // tiyin, 1 000 so'm

export type ShopOrder = { orderId: string; amount: number; status: 'new' | 'waiting' | 'paid' | 'cancelled' };

export type ShopTransaction = {
  id: number;
  provider: Provider;
  externalId: string;
  externalTime: Date;
  orderId: string;
  amount: number;
  state: number;
  reason: number | null;
  createTime: Date;
  performTime: Date | null;
  cancelTime: Date | null;
};

export interface ShopStore {
  findOrder(orderId: string): Promise<ShopOrder | null>;
  setOrderStatus(orderId: string, status: ShopOrder['status']): Promise<void>;
  findTransaction(provider: Provider, by: { externalId: string } | { id: number }): Promise<ShopTransaction | null>;
  addTransaction(data: Omit<ShopTransaction, 'id'>): Promise<ShopTransaction>;
  updateTransaction(id: number, data: Partial<ShopTransaction>): Promise<void>;
  listTransactions(provider: Provider, from: Date, to: Date): Promise<ShopTransaction[]>;
}

export type ShopAnswer = { status: number; body: string };
type Call = Pick<LabCall, 'headers' | 'body'>;

class PaymeError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly data: string | null = null,
  ) {
    super(message);
  }
}

const ms = (date: Date | null): number => date?.getTime() ?? 0;

/** Closes a transaction. A refund closes the order too, otherwise the order can be paid again. */
async function cancel(store: ShopStore, tx: ShopTransaction, reason: number, now: Date): Promise<ShopTransaction> {
  const change = { state: tx.state === 2 ? -2 : -1, reason, cancelTime: now };
  await store.updateTransaction(tx.id, change);
  if (tx.state === 2) await store.setOrderStatus(tx.orderId, 'cancelled');
  // An order that was paid another way in the meantime stays paid.
  else if ((await store.findOrder(tx.orderId))?.status === 'waiting') await store.setOrderStatus(tx.orderId, 'new');
  return { ...tx, ...change };
}

export async function answerPayme(account: ShopAccount, store: ShopStore, call: Call, now: Date): Promise<ShopAnswer> {
  const text = getMessages().lab.shop;
  let id: unknown = null;
  const answer = (body: Record<string, unknown>): ShopAnswer => ({ status: 200, body: JSON.stringify({ jsonrpc: '2.0', id, ...body }) });
  try {
    if (!safeEqual(call.headers.authorization ?? '', paymeAuthHeader(account.paymeKey))) throw new PaymeError(-32504, text.wrongKey);
    let request: { id?: unknown; method?: unknown; params?: Record<string, unknown> };
    try {
      request = JSON.parse(call.body) as typeof request;
    } catch {
      throw new PaymeError(-32700, text.badJson);
    }
    id = request?.id ?? null;
    const params = request?.params ?? {};

    const find = async (): Promise<ShopTransaction> => {
      const tx = await store.findTransaction('payme', { externalId: String(params.id) });
      if (!tx) throw new PaymeError(-31003, text.noTransaction);
      return tx;
    };
    const payableOrder = async (): Promise<ShopOrder> => {
      const orderId = String((params.account as Record<string, unknown> | undefined)?.[account.accountField] ?? '');
      const order = await store.findOrder(orderId);
      if (!order) throw new PaymeError(-31050, text.noOrder, account.accountField);
      if (order.status === 'paid' || order.status === 'cancelled') throw new PaymeError(-31051, text.orderClosed, account.accountField);
      if (order.status === 'waiting') throw new PaymeError(-31052, text.orderBusy, account.accountField);
      if (order.amount !== params.amount) throw new PaymeError(-31001, text.wrongAmount);
      return order;
    };
    const isOld = (tx: ShopTransaction): boolean => now.getTime() - ms(tx.createTime) > PAYME_LIFETIME_MS;

    switch (request?.method) {
      case 'CheckPerformTransaction':
        await payableOrder();
        return answer({ result: { allow: true } });

      case 'CreateTransaction': {
        let tx = await store.findTransaction('payme', { externalId: String(params.id) });
        if (!tx) {
          const order = await payableOrder();
          if (now.getTime() - Number(params.time) > PAYME_LIFETIME_MS) throw new PaymeError(-31008, text.expired);
          tx = await store.addTransaction({
            provider: 'payme', externalId: String(params.id), externalTime: new Date(Number(params.time)), orderId: order.orderId, amount: order.amount,
            state: 1, reason: null, createTime: now, performTime: null, cancelTime: null,
          });
          await store.setOrderStatus(order.orderId, 'waiting');
        } else if (tx.state !== 1) {
          throw new PaymeError(-31008, text.transactionClosed);
        } else if (isOld(tx)) {
          await cancel(store, tx, PAYME_REASON.timeout, now);
          throw new PaymeError(-31008, text.expired);
        }
        return answer({ result: { create_time: ms(tx.createTime), transaction: String(tx.id), state: 1 } });
      }

      case 'PerformTransaction': {
        const tx = await find();
        let performTime = tx.performTime;
        if (tx.state === 1) {
          if (isOld(tx)) {
            await cancel(store, tx, PAYME_REASON.timeout, now);
            throw new PaymeError(-31008, text.expired);
          }
          // Another payment may have closed the order in the meantime.
          if ((await store.findOrder(tx.orderId))?.status === 'paid') throw new PaymeError(-31008, text.orderPaid);
          performTime = now;
          await store.updateTransaction(tx.id, { state: 2, performTime });
          await store.setOrderStatus(tx.orderId, 'paid');
        } else if (tx.state !== 2) {
          throw new PaymeError(-31008, text.transactionClosed);
        }
        return answer({ result: { transaction: String(tx.id), perform_time: ms(performTime), state: 2 } });
      }

      case 'CancelTransaction': {
        const tx = await find();
        const closed = tx.state > 0 ? await cancel(store, tx, Number(params.reason), now) : tx;
        return answer({ result: { transaction: String(tx.id), cancel_time: ms(closed.cancelTime), state: closed.state } });
      }

      case 'CheckTransaction': {
        const tx = await find();
        return answer({
          result: { create_time: ms(tx.createTime), perform_time: ms(tx.performTime), cancel_time: ms(tx.cancelTime), transaction: String(tx.id), state: tx.state, reason: tx.reason },
        });
      }

      case 'GetStatement': {
        const list = await store.listTransactions('payme', new Date(Number(params.from)), new Date(Number(params.to)));
        const transactions = list.map((tx) => ({
          id: tx.externalId, time: ms(tx.externalTime), amount: tx.amount, account: { [account.accountField]: tx.orderId },
          create_time: ms(tx.createTime), perform_time: ms(tx.performTime), cancel_time: ms(tx.cancelTime), transaction: String(tx.id), state: tx.state, reason: tx.reason,
        }));
        return answer({ result: { transactions } });
      }

      default:
        throw new PaymeError(-32601, text.noMethod);
    }
  } catch (error) {
    if (!(error instanceof PaymeError)) throw error;
    return answer({ error: { code: error.code, message: { uz: error.message, ru: error.message, en: error.message }, data: error.data } });
  }
}

/** Old unfinished Click style payments free the order after a day; the protocol names no time limit. */
const CLICK_LIFETIME_MS = DAY;

export async function answerClick(account: ShopAccount, store: ShopStore, call: Call, now: Date): Promise<ShopAnswer> {
  const text = getMessages().lab.shop;
  const fields = Object.fromEntries(new URLSearchParams(call.body));
  const answer = (error: number, note: string, extra: Record<string, unknown> = {}): ShopAnswer => ({
    status: 200,
    body: JSON.stringify({ click_trans_id: Number(fields.click_trans_id) || null, merchant_trans_id: fields.merchant_trans_id ?? null, ...extra, error, error_note: note }),
  });

  const { action = '', sign_string = '', merchant_trans_id: orderId = '', click_trans_id: externalId = '' } = fields;
  const needed = ['click_trans_id', 'service_id', 'merchant_trans_id', 'amount', 'action', 'error', 'sign_time', 'sign_string', ...(action === '1' ? ['merchant_prepare_id'] : [])];
  if (needed.some((name) => !fields[name])) return answer(-8, text.missingField);
  if (!safeEqual(sign_string, clickSign(fields, account.clickSecret))) return answer(-1, text.wrongSign);
  if (action !== '0' && action !== '1') return answer(-3, text.noAction);
  const order = await store.findOrder(orderId);
  if (!order) return answer(-5, text.noOrder);
  const amountIsRight = Math.abs(Number(fields.amount) - order.amount / 100) < 0.01;

  if (action === '0') {
    if (order.status === 'paid') return answer(-4, text.orderPaid);
    if (!amountIsRight) return answer(-2, text.wrongAmount);
    if (order.status === 'cancelled') return answer(-9, text.orderClosed);
    let tx = await store.findTransaction('click', { externalId });
    if (tx && tx.state !== 1) return answer(-9, text.transactionClosed);
    if (!tx) {
      tx = await store.addTransaction({
        provider: 'click', externalId, externalTime: now, orderId, amount: order.amount, state: 1, reason: null, createTime: now, performTime: null, cancelTime: null,
      });
      await store.setOrderStatus(orderId, 'waiting');
    }
    return answer(0, 'Success', { merchant_prepare_id: tx.id });
  }

  const tx = await store.findTransaction('click', { id: Number(fields.merchant_prepare_id) || 0 });
  if (!tx || tx.orderId !== orderId || tx.externalId !== externalId) return answer(-6, text.noTransaction);
  if (tx.state === 2) return answer(-4, text.orderPaid);
  if (!amountIsRight) return answer(-2, text.wrongAmount);
  if (tx.state < 0) return answer(-9, text.transactionClosed);
  if (Number(fields.error) < 0 || now.getTime() - ms(tx.createTime) > CLICK_LIFETIME_MS) {
    await cancel(store, tx, PAYME_REASON.executionError, now);
    return answer(-9, text.transactionClosed);
  }
  if (order.status === 'paid') return answer(-4, text.orderPaid);
  await store.updateTransaction(tx.id, { state: 2, performTime: now });
  await store.setOrderStatus(orderId, 'paid');
  return answer(0, 'Success', { merchant_prepare_id: tx.id, merchant_confirm_id: tx.id });
}
