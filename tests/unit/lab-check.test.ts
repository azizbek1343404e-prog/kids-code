import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { makeTestOrders, runCheck, type ScenarioResult } from '@/features/lab/check';
import { clickSign } from '@/features/lab/click';
import { answerPayme, TEST_ORDER_AMOUNT } from '@/features/lab/sample-shop';
import type { LabCall, Provider, Transport } from '@/features/lab/types';
import { getMessages } from '@/lib/i18n';
import { HOUR } from '@/lib/time';
import { changeJson, memoryStore, shopTransport, testAccount, type Json } from '../helpers/shop';

const account = testAccount();
const check = (provider: Provider, send: Transport): Promise<ScenarioResult[]> => runCheck({ provider, account, orders: makeTestOrders(), amount: TEST_ORDER_AMOUNT, send });
const ids = (results: ScenarioResult[], status: ScenarioResult['status']): string[] => results.filter((item) => item.status === status).map((item) => item.id);

const isMethod = (call: LabCall, method: string): boolean => call.operation === method;
const editCall = (call: LabCall, change: (json: Json) => void): LabCall => ({ ...call, body: changeJson(call.body, change) });
const editFields = (call: LabCall, change: (fields: Record<string, string>) => void): LabCall => {
  const fields = Object.fromEntries(new URLSearchParams(call.body));
  change(fields);
  fields.sign_string = clickSign(fields, account.clickSecret);
  return { ...call, body: new URLSearchParams(fields).toString() };
};
const isJson = (text: string): boolean => {
  try {
    return Boolean(JSON.parse(text));
  } catch {
    return false;
  }
};

describe('signature', () => {
  it('follows the documented order of fields', () => {
    const fields = { click_trans_id: '11', service_id: '22', merchant_trans_id: '33', merchant_prepare_id: '44', amount: '1000.00', action: '1', sign_time: '2026-12-26 14:05:09' };
    const md5 = (text: string) => createHash('md5').update(text).digest('hex');
    expect(clickSign(fields, 'SIR')).toBe(md5('1122SIR33441000.0012026-12-26 14:05:09'));
    expect(clickSign({ ...fields, action: '0' }, 'SIR')).toBe(md5('1122SIR331000.0002026-12-26 14:05:09'));
  });
});

describe('a correct shop', () => {
  it.each(['payme', 'click'] as const)('passes every %s scenario', async (provider) => {
    const results = await check(provider, shopTransport(account));
    expect(results.filter((item) => item.status !== 'pass')).toEqual([]);
    expect(results).toHaveLength(provider === 'payme' ? 25 : 15);
  });

  it('every scenario has its texts, and no text is left without a scenario', async () => {
    for (const provider of ['payme', 'click'] as const) {
      const results = await check(provider, shopTransport(account));
      expect(results.map((item) => item.id).toSorted()).toEqual(Object.keys(getMessages().lab.scenarios[provider]).toSorted());
    }
  });

  it('closes an open transaction after 12 hours', async () => {
    const store = memoryStore([{ orderId: '1', amount: 500_00, status: 'new' }]);
    let time = new Date('2026-12-26T00:00:00Z');
    const send = shopTransport(account, { store }, () => time);
    const { paymeCall, readPayme } = await import('@/features/lab/payme');
    const call = async (method: string, params: Record<string, unknown>) => readPayme(await send(paymeCall(account, method, params)));
    await call('CreateTransaction', { id: 'a', time: time.getTime(), amount: 500_00, account: { order_id: '1' } });
    time = new Date(time.getTime() + 13 * HOUR);
    expect(await call('PerformTransaction', { id: 'a' })).toMatchObject({ error: { code: -31008 } });
    expect(store.transactions[0]).toMatchObject({ state: -1, reason: 4 });
    expect(store.orders.get('1')?.status).toBe('new');
  });

  it('never sells one order twice, even through two payment systems', async () => {
    const store = memoryStore([{ orderId: '1', amount: 1000_00, status: 'new' }]);
    const send = shopTransport(account, { store });
    const { paymeCall, readPayme } = await import('@/features/lab/payme');
    const { clickCall, prepareIdOf, readClick } = await import('@/features/lab/click');
    const order = { transId: '5', docId: '6', orderId: '1', amount: '1000.00' };
    await send(paymeCall(account, 'CreateTransaction', { id: 'a', time: Date.now(), amount: 1000_00, account: { order_id: '1' } }));
    const prepareId = prepareIdOf(readClick(await send(clickCall(account, { ...order, action: '0' }))));
    expect(readClick(await send(clickCall(account, { ...order, action: '1', prepareId })))).toMatchObject({ error: 0 });
    expect(readPayme(await send(paymeCall(account, 'PerformTransaction', { id: 'a' })))).toMatchObject({ error: { code: -31008 } });
    await send(paymeCall(account, 'CancelTransaction', { id: 'a', reason: 3 }));
    expect(store.orders.get('1')?.status).toBe('paid');
  });
});

describe('a Payme style shop with one mistake fails exactly the scenario about it', () => {
  const valid = `Basic ${Buffer.from(`Paycom:${account.paymeKey}`).toString('base64')}`;
  const open = memoryStore();
  const seen = new Set<string>();
  const again = (call: LabCall): boolean => {
    const key = `${call.operation}:${(JSON.parse(call.body) as Json).params?.id}`;
    return seen.has(key) || !seen.add(key);
  };

  const mistakes: [string, Parameters<typeof shopTransport>[1], string[]][] = [
    ['does not check the key', { before: (call) => ({ ...call, headers: { authorization: valid } }) }, ['no_auth', 'wrong_key']],
    ['only looks whether a key is there', { before: (call) => (call.headers.authorization ? { ...call, headers: { authorization: valid } } : call) }, ['wrong_key']],
    ['answers a wrong key with HTTP 401', { after: (reply) => (reply.body.includes('-32504') ? { ...reply, status: 401, problem: undefined } : reply) }, ['no_auth', 'wrong_key']],
    ['crashes on broken JSON', { after: (reply, call) => (isJson(call.body) ? reply : { ...reply, status: 500, problem: undefined, body: '<h1>Error</h1>' }) }, ['broken_json']],
    ['does not check the amount', { before: (call) => (isJson(call.body) ? editCall(call, (json) => json.params?.amount && (json.params.amount = TEST_ORDER_AMOUNT)) : call) }, ['wrong_amount', 'create_amount']],
    ['uses a wrong code for a missing order', { after: (reply) => ({ ...reply, body: reply.body.replace('-31050', '-31001') }) }, ['unknown_order']],
    ['writes a new time on a repeated create', { after: (reply, call) => (isMethod(call, 'CreateTransaction') && reply.body.includes('"result"') && again(call) ? { ...reply, body: changeJson(reply.body, (json) => (json.result.create_time += 5)) } : reply) }, ['create_repeat']],
    ['opens a second transaction for a busy order', { store: { ...open, findOrder: async (id) => { const order = await open.findOrder(id); return order && { ...order, status: order.status === 'waiting' ? 'new' : order.status }; } } }, ['busy_order']],
    ['writes a new time on a repeated perform', { after: (reply, call) => (isMethod(call, 'PerformTransaction') && reply.body.includes('"result"') && again(call) ? { ...reply, body: changeJson(reply.body, (json) => (json.result.perform_time += 5)) } : reply) }, ['perform_repeat']],
    ['forgets that a refund is -2', { after: (reply, call) => (isMethod(call, 'CancelTransaction') ? { ...reply, body: reply.body.replace('"state":-2', '"state":-1') } : reply) }, ['cancel_performed']],
    ['accepts very old transactions', { before: (call) => (isMethod(call, 'CreateTransaction') ? editCall(call, (json) => json.params.time < Date.now() - HOUR && (json.params.time = Date.now())) : call) }, ['expired']],
    ['returns an empty statement', { after: (reply, call) => (isMethod(call, 'GetStatement') ? { ...reply, body: changeJson(reply.body, (json) => (json.result.transactions = [])) } : reply) }, ['statement']],
    ['returns everything in the statement', { before: (call) => (isMethod(call, 'GetStatement') ? editCall(call, (json) => (json.params.from = 0, json.params.to = Date.now() * 2)) : call) }, ['statement']],
    ['sends time in seconds', { after: (reply, call) => (isMethod(call, 'PerformTransaction') && reply.body.includes('"result"') ? { ...reply, body: changeJson(reply.body, (json) => (json.result.perform_time = Math.floor(json.result.perform_time / 1000))) } : reply) }, ['perform', 'cancel_performed']],
  ];

  it.each(mistakes)('%s', async (_name, mistake, expected) => {
    seen.clear();
    const results = await check('payme', shopTransport(account, mistake));
    const failed = ids(results, 'fail');
    // "cancel_performed" also performs a payment, but it waits until "perform" is right.
    expect(failed).toEqual(expected.filter((id) => ids(results, 'skip').includes(id) === false));
    expect(failed.length).toBeGreaterThan(0);
  });

  it('explains one cause instead of thirty red lines when the server is silent', async () => {
    const results = await check('payme', async () => ({ problem: 'CONNECT_FAILED', headers: {}, body: '', durationMs: 1 }));
    expect(ids(results, 'fail')).toEqual(['reach']);
    expect(ids(results, 'skip')).toHaveLength(24);
  });

  it('stops when the server dies in the middle', async () => {
    let calls = 0;
    const send = shopTransport(account);
    const results = await check('payme', async (call) => ((calls += 1) > 8 ? { problem: 'TIMEOUT', headers: {}, body: '', durationMs: 1 } : send(call)));
    expect(ids(results, 'fail')).toHaveLength(2);
    expect(calls).toBe(10);
  });

  it('keeps to its time budget', async () => {
    let time = 1_800_000_000_000;
    const send: Transport = async (call) => {
      time += 9000;
      const store = memoryStore();
      const { status, body } = await answerPayme(account, store, call, new Date(time));
      return { status, body, headers: {}, durationMs: 9000 };
    };
    const results = await runCheck({ provider: 'payme', account, orders: makeTestOrders(), amount: TEST_ORDER_AMOUNT, send, now: () => time });
    expect(results.filter((item) => item.status !== 'skip').length).toBeLessThan(9);
  });
});

describe('a Click style shop with one mistake fails exactly the scenario about it', () => {
  const done = new Set<string>();
  const mistakes: [string, Parameters<typeof shopTransport>[1], string[]][] = [
    ['does not check the signature', { before: (call) => editFields(call, () => {}) }, ['prepare_sign', 'complete_sign']],
    ['does not check the amount', { before: (call) => (call.auth === 'valid' ? editFields(call, (fields) => (fields.amount = '1000.00')) : call) }, ['prepare_amount', 'complete_amount']],
    ['thinks that Complete always means paid', { before: (call) => (call.auth === 'valid' ? editFields(call, (fields) => (fields.error = '0')) : call) }, ['card_failed']],
    ['celebrates a repeated Complete', {
      after: (reply, call) => {
        const fields = Object.fromEntries(new URLSearchParams(call.body));
        if (fields.action !== '1' || !done.has(fields.click_trans_id ?? '')) {
          if (fields.action === '1' && reply.body.includes('"error":0')) done.add(fields.click_trans_id ?? '');
          return reply;
        }
        return { ...reply, body: reply.body.replace('"error":-4', '"error":0') };
      },
    }, ['complete_repeat']],
    ['forgets merchant_prepare_id', { after: (reply, call) => (call.operation === 'Prepare' ? { ...reply, body: changeJson(reply.body, (json) => delete json.merchant_prepare_id) } : reply) }, ['prepare']],
    ['answers with text', { after: (reply) => ({ ...reply, body: 'OK' }) }, ['reach']],
  ];

  it.each(mistakes)('%s', async (_name, mistake, expected) => {
    done.clear();
    expect(ids(await check('click', shopTransport(account, mistake)), 'fail')).toEqual(expected);
  });

  it('notices a signature made from a number instead of the text', async () => {
    const results = await check('click', shopTransport(account, {
      before: (call) => {
        const fields = Object.fromEntries(new URLSearchParams(call.body));
        const sign = clickSign({ ...fields, amount: String(Number(fields.amount)) }, account.clickSecret);
        return sign === fields.sign_string ? call : { ...call, body: call.body.replace(/sign_string=\w+/, 'sign_string=x') };
      },
    }));
    expect(ids(results, 'fail')).toContain('prepare');
    expect(results.find((item) => item.id === 'prepare')?.got).toMatchObject({ is: 'error', values: { code: -1 } });
  });
});
