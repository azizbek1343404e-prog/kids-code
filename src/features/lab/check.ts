import { randomBytes, randomInt } from 'node:crypto';
import { randomText } from '@/lib/crypto';
import { DAY, MINUTE } from '@/lib/time';
import { clickAmount, clickCall, prepareIdOf, readClick, wantCode, wantEcho, type ClickReply, type ClickRequest } from './click';
import { isAccountError, PAYME_LIFETIME_MS, PAYME_REASON, paymeCall, readPayme, wantError, wantResult, type PaymeReply, type Shape } from './payme';
import { TEST_ORDER_PREFIX } from './sample-shop';
import type { AuthKind, Got, Provider, ShopAccount, Transport } from './types';

/** "Check my integration": plays every situation a payment system can create and judges the answers. */

export type ScenarioResult = {
  id: string;
  status: 'pass' | 'fail' | 'skip';
  got?: Got;
  /** Why it was skipped: an earlier scenario must pass first, or the server stopped answering. */
  waitsFor?: string;
  logId?: string;
};

export type CheckInput = {
  provider: Provider;
  account: ShopAccount;
  /** Unpaid orders of the same price. */
  orders: string[];
  amount: number; // tiyin
  send: Transport;
  lastLogId?: () => string | undefined;
  fail?: () => void;
  now?: () => number;
  /** Total time for the whole run. */
  budgetMs?: number;
};

export const MIN_CHECK_ORDERS = 4;
export const makeTestOrders = (): string[] => {
  const run = randomText(8);
  return ['A', 'B', 'C', 'D', 'E'].map((letter) => `${TEST_ORDER_PREFIX}${run}-${letter}`);
};

type Scenario = { id: string; needs?: string; run: () => Promise<Got | null> };

export async function runCheck(input: CheckInput): Promise<ScenarioResult[]> {
  const { lastLogId, fail, now = Date.now, budgetMs = MINUTE } = input;
  const deadline = now() + budgetMs;
  const results: ScenarioResult[] = [];
  const passed = new Set<string>();
  let stopped = false;
  let silent = 0;
  for (const { id, needs, run } of input.provider === 'payme' ? paymeScenarios(input) : clickScenarios(input)) {
    if (stopped || now() > deadline) {
      results.push({ id, status: 'skip' });
      continue;
    }
    if (needs && !passed.has(needs)) {
      results.push({ id, status: 'skip', waitsFor: needs });
      continue;
    }
    const got = await run();
    if (got) {
      fail?.();
      results.push({ id, status: 'fail', got, logId: lastLogId?.() });
      silent = got.is === 'problem' ? silent + 1 : 0;
      // One clear problem is easier to fix than thirty red lines with the same cause.
      if (id === 'reach' || silent === 2) stopped = true;
    } else {
      silent = 0;
      passed.add(id);
      results.push({ id, status: 'pass', logId: lastLogId?.() });
    }
  }
  return results;
}

/** Compares a repeated answer with the first one. */
function wantSame(reply: PaymeReply, first: PaymeReply, fields: string[]): Got | null {
  if (!('result' in reply) || !('result' in first)) return wantResult(reply, {});
  for (const field of fields) {
    const [before, after] = [first.result[field], reply.result[field]];
    if (before !== after) return { is: 'changed', values: { field, first: String(before).slice(0, 60), second: String(after).slice(0, 60) } };
  }
  return null;
}

const CREATED: Shape = { create_time: 'time', transaction: 'id', state: { is: 1 } };
const PERFORMED: Shape = { transaction: 'id', perform_time: 'time', state: { is: 2 } };
const CANCELLED: Shape = { transaction: 'id', cancel_time: 'time', state: { is: -1 } };

function paymeScenarios({ account, orders, amount, send, now = Date.now }: CheckInput): Scenario[] {
  const [orderA = '', orderB = '', orderC = '', orderD = '', orderE = orderD] = orders;
  const started = now();
  const call = async (method: string, params: Record<string, unknown>, options: { auth?: AuthKind; rawBody?: string } = {}): Promise<PaymeReply> => readPayme(await send(paymeCall(account, method, params, options)));
  const order = (orderId: string, price = amount) => ({ amount: price, account: { [account.accountField]: orderId } });
  const newId = () => randomBytes(12).toString('hex');
  const is = (...codes: number[]) => (code: number) => codes.includes(code);
  /** The official sample answers with an account error, the sandbox also accepts "cannot perform". */
  const refused = (code: number) => isAccountError(code) || code === -31008;

  const main = { id: newId(), time: now() };
  const second = { id: newId(), time: now() };
  const refund = { id: newId(), time: now() };
  let created: PaymeReply;
  let performed: PaymeReply;
  let cancelled: PaymeReply;

  return [
    {
      id: 'reach',
      run: async () => {
        const reply = await call('CheckPerformTransaction', order(orderA));
        return 'got' in reply ? reply.got : null;
      },
    },
    { id: 'no_auth', run: async () => wantError(await call('CheckPerformTransaction', order(orderA), { auth: 'none' }), is(-32504)) },
    { id: 'wrong_key', run: async () => wantError(await call('CheckPerformTransaction', order(orderA), { auth: 'wrong' }), is(-32504)) },
    { id: 'unknown_method', run: async () => wantError(await call('NoSuchMethod', {}), is(-32601)) },
    { id: 'broken_json', run: async () => wantError(await call('CheckPerformTransaction', {}, { rawBody: '{"jsonrpc":"2.0","method":"CheckPerf' }), is(-32700, -32600)) },
    { id: 'can_pay', run: async () => wantResult(await call('CheckPerformTransaction', order(orderA)), { allow: { is: true } }) },
    { id: 'wrong_amount', run: async () => wantError(await call('CheckPerformTransaction', order(orderA, amount + 100)), is(-31001)) },
    { id: 'unknown_order', run: async () => wantError(await call('CheckPerformTransaction', order(`YOQ-${randomText(8)}`)), isAccountError) },
    { id: 'create_amount', run: async () => wantError(await call('CreateTransaction', { id: newId(), time: now(), ...order(orderE, amount + 100) }), is(-31001)) },
    { id: 'perform_unknown', run: async () => wantError(await call('PerformTransaction', { id: main.id }), is(-31003)) },
    {
      id: 'create',
      run: async () => {
        created = await call('CreateTransaction', { ...main, ...order(orderA) });
        return wantResult(created, CREATED);
      },
    },
    { id: 'create_repeat', needs: 'create', run: async () => wantSame(await call('CreateTransaction', { ...main, ...order(orderA) }), created, ['create_time', 'transaction', 'state']) },
    { id: 'busy_order', needs: 'create', run: async () => wantError(await call('CreateTransaction', { id: newId(), time: now(), ...order(orderA) }), refused) },
    {
      id: 'check_created',
      needs: 'create',
      run: async () => {
        const reply = await call('CheckTransaction', { id: main.id });
        return wantResult(reply, { ...CREATED, perform_time: { is: 0 }, cancel_time: { is: 0 }, reason: { is: null } }) ?? wantSame(reply, created, ['create_time', 'transaction']);
      },
    },
    {
      id: 'perform',
      needs: 'create',
      run: async () => {
        performed = await call('PerformTransaction', { id: main.id });
        return wantResult(performed, PERFORMED);
      },
    },
    { id: 'perform_repeat', needs: 'perform', run: async () => wantSame(await call('PerformTransaction', { id: main.id }), performed, ['perform_time', 'transaction', 'state']) },
    {
      id: 'check_performed',
      needs: 'perform',
      run: async () => {
        const reply = await call('CheckTransaction', { id: main.id });
        return wantResult(reply, { ...PERFORMED, create_time: 'time', cancel_time: { is: 0 }, reason: { is: null } }) ?? wantSame(reply, performed, ['perform_time']);
      },
    },
    { id: 'paid_order', needs: 'perform', run: async () => wantError(await call('CreateTransaction', { id: newId(), time: now(), ...order(orderA) }), refused) },
    {
      id: 'cancel_created',
      needs: 'create',
      run: async () => {
        const opened = wantResult(await call('CreateTransaction', { ...second, ...order(orderB) }), CREATED);
        if (opened) return opened;
        cancelled = await call('CancelTransaction', { id: second.id, reason: PAYME_REASON.executionError });
        return wantResult(cancelled, CANCELLED);
      },
    },
    { id: 'cancel_repeat', needs: 'cancel_created', run: async () => wantSame(await call('CancelTransaction', { id: second.id, reason: PAYME_REASON.executionError }), cancelled, ['cancel_time', 'transaction', 'state']) },
    { id: 'perform_cancelled', needs: 'cancel_created', run: async () => wantError(await call('PerformTransaction', { id: second.id }), is(-31008)) },
    { id: 'cancel_unknown', run: async () => wantError(await call('CancelTransaction', { id: newId(), reason: PAYME_REASON.executionError }), is(-31003)) },
    {
      id: 'cancel_performed',
      needs: 'perform',
      run: async () => {
        const opened = wantResult(await call('CreateTransaction', { ...refund, ...order(orderC) }), CREATED) ?? wantResult(await call('PerformTransaction', { id: refund.id }), PERFORMED);
        if (opened) return opened;
        const reply = await call('CancelTransaction', { id: refund.id, reason: PAYME_REASON.refund });
        // Refusing a refund is allowed when the goods cannot come back.
        return 'error' in reply ? wantError(reply, is(-31007)) : wantResult(reply, { ...CANCELLED, state: { is: -2 } });
      },
    },
    { id: 'expired', needs: 'create', run: async () => wantError(await call('CreateTransaction', { id: newId(), time: now() - PAYME_LIFETIME_MS - MINUTE, ...order(orderD) }), refused) },
    {
      id: 'statement',
      needs: 'create',
      run: async () => {
        // A minute of room on both sides for clocks that are not exact.
        const reply = await call('GetStatement', { from: started - MINUTE, to: now() + MINUTE });
        const wrong = wantResult(reply, {});
        if (wrong || !('result' in reply)) return wrong;
        const list = reply.result.transactions;
        if (!Array.isArray(list)) return { is: 'missing', values: { field: 'transactions' } };
        const entry = (list as Record<string, unknown>[]).find((item) => item?.id === main.id);
        if (!entry) return { is: 'not_listed' };
        const wrongEntry = wantResult({ result: entry }, { time: { is: main.time }, amount: { is: amount }, create_time: 'time', transaction: 'id' });
        if (wrongEntry) return wrongEntry;
        const yesterday = await call('GetStatement', { from: started - 2 * DAY, to: started - DAY });
        const older = 'result' in yesterday && Array.isArray(yesterday.result.transactions) ? (yesterday.result.transactions as Record<string, unknown>[]) : [];
        return older.some((item) => item?.id === main.id) ? { is: 'listed_outside' } : null;
      },
    },
  ];
}

function clickScenarios({ account, orders, amount, send, now = Date.now }: CheckInput): Scenario[] {
  // Dangerous scenarios get their own orders: one mistake must not turn the main payment red too.
  const [orderA = '', orderB = '', orderC = '', orderD = '', orderE = orderD] = orders;
  const number = () => String(randomInt(100_000_000, 2_000_000_000));
  // Both ways of writing the same price: the signature must be made from the text that arrived.
  const withCents = clickAmount(amount);
  const short = String(amount / 100);
  const wrongAmount = clickAmount(amount + 100);
  const call = async (request: Omit<ClickRequest, 'docId'>, auth: AuthKind = 'valid'): Promise<ClickReply> => readClick(await send(clickCall(account, { docId: number(), ...request }, { auth, now: new Date(now()) })));

  /** Opens a payment for another order and hands its number to the next step. */
  const prepared = async (orderId: string, price: string, next: (payment: Omit<ClickRequest, 'docId' | 'action'>) => Promise<Got | null>): Promise<Got | null> => {
    const payment = { transId: number(), orderId, amount: price };
    const reply = await call({ ...payment, action: '0' });
    return wantCode(reply, 0) ?? next({ ...payment, prepareId: prepareIdOf(reply) });
  };

  const main = { transId: number(), orderId: orderA, amount: withCents };
  let prepareId = '';
  let refused: Omit<ClickRequest, 'docId' | 'action'>;

  return [
    {
      id: 'reach',
      run: async () => {
        const reply = await call({ transId: number(), orderId: orderA, amount: withCents, action: '0' }, 'wrong');
        return 'got' in reply ? reply.got : null;
      },
    },
    { id: 'prepare_sign', run: async () => wantCode(await call({ transId: number(), orderId: orderA, amount: withCents, action: '0' }, 'wrong'), -1) },
    { id: 'prepare_amount', run: async () => wantCode(await call({ transId: number(), orderId: orderA, amount: wrongAmount, action: '0' }), -2) },
    { id: 'prepare_unknown', run: async () => wantCode(await call({ transId: number(), orderId: `YOQ-${randomText(8)}`, amount: withCents, action: '0' }), -5) },
    { id: 'bad_action', run: async () => wantCode(await call({ transId: number(), orderId: orderA, amount: withCents, action: '7' }), -3) },
    { id: 'complete_unknown', run: async () => wantCode(await call({ transId: number(), orderId: orderE, amount: withCents, action: '1', prepareId: '999999999' }), -6) },
    {
      id: 'prepare',
      run: async () => {
        const reply = await call({ ...main, action: '0' });
        prepareId = prepareIdOf(reply);
        return wantEcho(reply, main) ?? (prepareId ? null : { is: 'missing', values: { field: 'merchant_prepare_id' } });
      },
    },
    {
      id: 'prepare_repeat',
      needs: 'prepare',
      run: async () => {
        const reply = await call({ ...main, action: '0' });
        const wrong = wantCode(reply, 0);
        // A new number is not forbidden, but then the payment system continues with it.
        if (!wrong) prepareId = prepareIdOf(reply) || prepareId;
        return wrong;
      },
    },
    { id: 'complete_sign', needs: 'prepare', run: () => prepared(orderC, withCents, async (payment) => wantCode(await call({ ...payment, action: '1' }, 'wrong'), -1)) },
    { id: 'complete_amount', needs: 'prepare', run: () => prepared(orderD, withCents, async (payment) => wantCode(await call({ ...payment, amount: wrongAmount, action: '1' }), -2)) },
    { id: 'complete', needs: 'prepare', run: async () => wantEcho(await call({ ...main, action: '1', prepareId }), main) },
    { id: 'complete_repeat', needs: 'complete', run: async () => wantCode(await call({ ...main, action: '1', prepareId }), -4) },
    { id: 'prepare_paid', needs: 'complete', run: async () => wantCode(await call({ transId: number(), orderId: orderA, amount: withCents, action: '0' }), -4) },
    {
      id: 'card_failed',
      needs: 'prepare',
      run: () =>
        prepared(orderB, short, async (payment) => {
          refused = payment;
          return wantCode(await call({ ...payment, action: '1', error: -1, errorNote: 'Payment failed' }), -9);
        }),
    },
    { id: 'complete_cancelled', needs: 'card_failed', run: async () => wantCode(await call({ ...refused, action: '1' }), -9) },
  ];
}
