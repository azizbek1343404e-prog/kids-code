import { randomBytes } from 'node:crypto';
import { answerClick, answerPayme, TEST_ORDER_AMOUNT, TEST_ORDER_PREFIX, type ShopOrder, type ShopStore, type ShopTransaction } from '@/features/lab/sample-shop';
import type { LabCall, LabReply, ShopAccount, Transport } from '@/features/lab/types';

export const testAccount = (change: Partial<ShopAccount> = {}): ShopAccount => ({
  merchantId: randomBytes(12).toString('hex'),
  paymeKey: 'test_kalit',
  clickServiceId: 12345,
  clickMerchantId: 6789,
  clickSecret: 'test_sir',
  accountField: 'order_id',
  paymeUrl: 'shop/payme',
  clickPrepareUrl: 'shop/click/prepare',
  clickCompleteUrl: 'shop/click/complete',
  ...change,
});

/** The sample shop's storage without a database. */
export function memoryStore(orders: ShopOrder[] = []): ShopStore & { orders: Map<string, ShopOrder>; transactions: ShopTransaction[] } {
  const known = new Map(orders.map((order) => [order.orderId, order]));
  const transactions: ShopTransaction[] = [];
  return {
    orders: known,
    transactions,
    async findOrder(orderId) {
      if (orderId.startsWith(TEST_ORDER_PREFIX) && !known.has(orderId)) known.set(orderId, { orderId, amount: TEST_ORDER_AMOUNT, status: 'new' });
      const order = known.get(orderId);
      return order ? { ...order } : null;
    },
    async setOrderStatus(orderId, status) {
      const order = known.get(orderId);
      if (order) order.status = status;
    },
    async findTransaction(provider, by) {
      const found = transactions.find((tx) => tx.provider === provider && ('id' in by ? tx.id === by.id : tx.externalId === by.externalId));
      return found ? { ...found } : null;
    },
    async addTransaction(data) {
      const tx = { id: transactions.length + 1, ...data };
      transactions.push(tx);
      return { ...tx };
    },
    async updateTransaction(id, data) {
      Object.assign(transactions[id - 1] ?? {}, data);
    },
    async listTransactions(provider, from, to) {
      return transactions.filter((tx) => tx.provider === provider && tx.externalTime >= from && tx.externalTime <= to);
    },
  };
}

type Mistake = {
  /** Changes the request before the correct shop sees it. */
  before?: (call: LabCall) => LabCall;
  /** Changes the answer of the correct shop. */
  after?: (reply: LabReply, call: LabCall) => LabReply;
  store?: ShopStore;
};

/** A correct shop, or one with exactly one planted mistake. */
export function shopTransport(account: ShopAccount, { before, after, store = memoryStore() }: Mistake = {}, now: () => Date = () => new Date()): Transport {
  return async (call) => {
    const seen = before ? before(call) : call;
    const { status, body } = await (call.provider === 'payme' ? answerPayme : answerClick)(account, store, seen, now());
    const reply: LabReply = { status, body, headers: {}, durationMs: 1 };
    return after ? after(reply, call) : reply;
  };
}

// Tests read and change arbitrary JSON.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;
export const changeJson = (text: string, change: (json: Json) => void): string => {
  const json = JSON.parse(text) as Json;
  change(json);
  return JSON.stringify(json);
};
