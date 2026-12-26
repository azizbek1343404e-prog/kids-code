import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as pay } from '@/app/api/pay/route';
import { POST as retry } from '@/app/api/pay/[id]/retry/route';
import { DELETE as clearLogs } from '@/app/api/projects/[id]/lab/logs/route';
import { POST as replay } from '@/app/api/projects/[id]/lab/logs/[logId]/replay/route';
import { GET as example } from '@/app/api/projects/[id]/lab/example/route';
import { POST as check } from '@/app/api/projects/[id]/lab/check/route';
import { POST as newPayment } from '@/app/api/projects/[id]/lab/payments/route';
import { POST as rotate } from '@/app/api/projects/[id]/lab/rotate/route';
import { PATCH as saveServer, POST as createLab } from '@/app/api/projects/[id]/lab/route';
import { resetEnvForTests } from '@/config/env';
import { clickLink, parseClickLink, parsePaymeLink, paymeLink } from '@/features/lab/links';
import { answerClick, answerPayme } from '@/features/lab/sample-shop';
import type { ShopAccount } from '@/features/lab/types';
import { db } from '@/lib/db';
import { setLimit } from '@/lib/limits';
import { call, makeProject, makeUser } from '../helpers/app';
import { memoryStore, type Json } from '../helpers/shop';

type Person = Awaited<ReturnType<typeof makeUser>>;
let owner: Person;
let id: string;
const labOf = () => db.labAccount.findUniqueOrThrow({ where: { projectId: id } });
const as = (person: Person | null, params: Record<string, string>, body?: unknown, method = 'POST') => ({ method, params, ...(body !== undefined && { body }), ...(person && { cookie: person.cookie }) });

beforeEach(async () => {
  owner = await makeUser();
  id = await makeProject(owner.user.id, "Kitob do'koni");
  await call(createLab, as(owner, { id }));
});

/** Creates a payment through the form and returns the link part the pay API expects. */
async function linkFor(provider: 'payme' | 'click', orderId = '1001', amount = '25 000'): Promise<string> {
  const { data } = await call(newPayment, as(owner, { id }, { provider, orderId, amount }));
  const url = new URL(data.url);
  return provider === 'payme' ? url.pathname.replace('/pay/payme/', '') : url.search.slice(1);
}
const payWith = async (provider: 'payme' | 'click', link: string, card = 'success') => (await call(pay, { body: { provider, link, card } })).data;

describe('keys', () => {
  it('are made once, stay the same and work at once', async () => {
    const first = await labOf();
    expect(first).toMatchObject({ mode: 'sample', merchantId: expect.stringMatching(/^[a-f0-9]{24}$/), paymeKey: expect.stringMatching(/^test_/) });
    await call(createLab, as(owner, { id }));
    expect(await labOf()).toEqual(first);
  });

  it('rotation replaces the secrets only', async () => {
    const before = await labOf();
    await call(rotate, as(owner, { id }));
    const after = await labOf();
    expect(after.merchantId).toBe(before.merchantId);
    expect(after.paymeKey).not.toBe(before.paymeKey);
    expect(after.clickSecret).not.toBe(before.clickSecret);
  });
});

describe('strangers', () => {
  it('cannot see or change the lab of another user', async () => {
    const stranger = await makeUser();
    const log = await db.labLog.create({ data: { projectId: id, provider: 'payme', source: 'check', operation: 'x', url: 'x', requestHeaders: '{}', requestBody: '{}', durationMs: 1 } });
    const body = { provider: 'payme', checkMode: 'auto', orderId: '1', amount: 1000, mode: 'sample' };
    for (const person of [stranger, null]) {
      const expected = person ? 404 : 401;
      for (const [handler, method] of [[createLab, 'POST'], [saveServer, 'PATCH'], [rotate, 'POST'], [newPayment, 'POST'], [check, 'POST'], [clearLogs, 'DELETE']] as const) {
        expect((await call(handler as typeof check, as(person, { id }, body, method))).status).toBe(expected);
      }
      expect((await call(replay, as(person, { id, logId: log.id }))).status).toBe(expected);
      expect((await call(example, { method: 'GET', params: { id }, path: '/x?lang=python&kind=site', ...(person && { cookie: person.cookie }) })).status).toBe(expected);
    }
    // A log entry is found only through its own project.
    const other = await makeProject(stranger.user.id, 'Boshqa');
    await call(createLab, as(stranger, { id: other }));
    expect((await call(replay, as(stranger, { id: other, logId: log.id }))).status).toBe(404);
    expect(await db.labLog.count({ where: { projectId: id } })).toBe(1);
  });
});

describe('payment links', () => {
  const account = { merchantId: 'a'.repeat(24), accountField: 'order_id', clickServiceId: 12345, clickMerchantId: 678 };
  const order = { orderId: 'KC-7', amount: 2_500_050, returnUrl: 'https://dokon.uz/order/7?a=1&b=2' };

  it('survive the way there and back', () => {
    const payme = paymeLink('https://lab.uz', account, order).replace('https://lab.uz/pay/payme/', '');
    expect(parsePaymeLink(payme)).toEqual({ link: { shop: account.merchantId, account: { order_id: 'KC-7' }, amount: 2_500_050, returnUrl: order.returnUrl } });
    expect(parsePaymeLink(payme.replace(/=+$/, '').replaceAll('+', '-').replaceAll('/', '_'))).toEqual(parsePaymeLink(payme));
    expect(parseClickLink(new URL(clickLink('https://lab.uz', account, order)).search.slice(1))).toEqual({
      link: { shop: '12345', clickMerchantId: '678', account: { order: 'KC-7' }, amount: 2_500_050, returnUrl: order.returnUrl },
    });
  });

  it.each([
    ['bu base64 emas', 'format'],
    [`ac.order_id=1;a=100`, 'merchant'],
    [`m=${'a'.repeat(24)};a=100`, 'account'],
    [`m=${'a'.repeat(24)};ac.order_id=1;a=250.5`, 'amount'],
    [`m=${'a'.repeat(24)};ac.order_id=1;a=0`, 'amount'],
    [`m=${'a'.repeat(24)};ac.order_id=<b>;a=100`, 'account'],
  ])('explains what is wrong with "%s"', (text, problem) => {
    const link = problem === 'format' ? text : Buffer.from(text).toString('base64');
    expect(parsePaymeLink(link)).toEqual({ problem });
  });

  it('never leads back to anything but a web page', () => {
    for (const c of ['javascript:alert(1)', 'data:text/html,x', 'https://user:pass@dokon.uz/', '//dokon.uz', 'x'.repeat(600)]) {
      const text = `m=${'a'.repeat(24)};ac.order_id=1;a=100;c=${c}`;
      expect(parsePaymeLink(Buffer.from(text).toString('base64'))).toMatchObject({ link: { returnUrl: '' } });
    }
  });
});

describe('a test payment through the sample shop', () => {
  it.each([
    ['payme', 'success', 'paid', ['CheckPerformTransaction', 'CreateTransaction', 'PerformTransaction']],
    ['payme', 'no_funds', 'failed', ['CheckPerformTransaction', 'CreateTransaction', 'CancelTransaction']],
    ['payme', 'expired_card', 'failed', ['CheckPerformTransaction']],
    ['payme', 'user_cancel', 'cancelled', ['CheckPerformTransaction', 'CreateTransaction', 'CancelTransaction']],
    ['payme', 'timeout', 'expired', ['CheckPerformTransaction', 'CreateTransaction', 'CancelTransaction']],
    ['click', 'success', 'paid', ['Prepare', 'Complete']],
    ['click', 'no_funds', 'failed', ['Prepare', 'Complete']],
    ['click', 'expired_card', 'failed', []],
    ['click', 'user_cancel', 'cancelled', ['Prepare', 'Complete']],
    ['click', 'timeout', 'expired', ['Prepare', 'Complete']],
  ] as const)('%s, card %s: %s', async (provider, card, status, operations) => {
    const result = await payWith(provider, await linkFor(provider), card);
    expect(result.status).toBe(status);
    expect(result.steps.every((step: Json) => step.ok)).toBe(true);
    const logs = await db.labLog.findMany({ where: { projectId: id }, orderBy: { createdAt: 'asc' } });
    expect(logs.map((log) => log.operation)).toEqual(operations);
    expect(logs.every((log) => log.responseStatus === 200 && !log.failed && log.paymentId === result.id)).toBe(true);
    const order = await db.sampleOrder.findFirstOrThrow({ where: { projectId: id, orderId: '1001' } });
    expect(order.status).toBe(status === 'paid' ? 'paid' : 'new');
  });

  it('a paid order cannot be paid again, and the page says why', async () => {
    await payWith('payme', await linkFor('payme'));
    const again = await payWith('click', await linkFor('click'));
    expect(again).toMatchObject({ status: 'failed', steps: [{ ok: false, problem: expect.stringContaining('-4') }] });
  });

  it('keeps the keys out of the log', async () => {
    await payWith('payme', await linkFor('payme'));
    await payWith('click', await linkFor('click', '1002'));
    const lab = await labOf();
    const everything = JSON.stringify(await db.labLog.findMany({ where: { projectId: id } }));
    for (const secret of [lab.paymeKey, lab.clickSecret, Buffer.from(`Paycom:${lab.paymeKey}`).toString('base64')]) expect(everything).not.toContain(secret);
  });

  it('refuses a broken or foreign link', async () => {
    const lab = await labOf();
    const other = clickLink('http://x', { ...lab, clickMerchantId: lab.clickMerchantId + 1 }, { orderId: '1', amount: 100_00 }).split('?')[1];
    for (const link of ['yoq', other]) expect((await call(pay, { body: { provider: 'click', link, card: 'success' } })).status).toBe(400);
    expect(await db.labPayment.count({ where: { projectId: id } })).toBe(0);
  });

  it('has an hourly limit that an admin can change', async () => {
    await setLimit('labPaymentsPerHour', 2);
    const link = await linkFor('payme');
    const statuses: number[] = [];
    for (let index = 0; index < 3; index += 1) statuses.push((await call(pay, { body: { provider: 'payme', link, card: 'no_funds' } })).status);
    expect(statuses).toEqual([200, 200, 429]);
    await db.setting.deleteMany();
  });
});

describe('check, log and replay', () => {
  it.each(['payme', 'click'])('the sample shop passes the whole %s check and is cleaned afterwards', async (provider) => {
    const { passed, total } = (await call(check, as(owner, { id }, { provider, checkMode: 'auto' }))).data;
    expect(passed).toBe(total);
    expect(await db.sampleOrder.count({ where: { projectId: id } })).toBe(0);
    expect(await db.sampleTransaction.count({ where: { projectId: id } })).toBe(0);
    expect(await db.labCheckRun.findFirst({ where: { projectId: id } })).toMatchObject({ provider, passed, total });
  });

  it('keeps only the newest entries', async () => {
    await setLimit('labLogsPerProject', 5);
    await call(check, as(owner, { id }, { provider: 'click', checkMode: 'auto' }));
    expect(await db.labLog.count({ where: { projectId: id } })).toBe(5);
    await db.setting.deleteMany();
  });

  it('manual mode needs at least four orders', async () => {
    const body = { provider: 'payme', checkMode: 'manual', checkPrice: '5 000' };
    const { status, error } = await call(check, as(owner, { id }, { ...body, checkOrders: '1, 2, 3, 3' }));
    expect(status).toBe(422);
    expect(error?.fields).toHaveProperty('checkOrders');
  });

  it('a request can be sent again, also after the keys changed', async () => {
    await payWith('click', await linkFor('click'));
    await payWith('payme', await linkFor('payme', '1002'));
    await call(rotate, as(owner, { id }));
    const logs = await db.labLog.findMany({ where: { projectId: id }, orderBy: { createdAt: 'asc' } });
    for (const [operation, expected] of [['Complete', '"error":-4'], ['PerformTransaction', '"state":2']]) {
      const entry = logs.find((log) => log.operation === operation);
      const { data } = await call(replay, as(owner, { id, logId: entry?.id ?? '' }));
      const again = await db.labLog.findUniqueOrThrow({ where: { id: data.id } });
      expect(again).toMatchObject({ source: 'replay', operation, failed: false });
      expect(again.responseBody).toContain(expected);
    }
    await call(clearLogs, as(owner, { id }, undefined, 'DELETE'));
    expect(await db.labLog.count({ where: { projectId: id } })).toBe(0);
    expect(await db.labPayment.count({ where: { projectId: id } })).toBe(2);
  });
});

describe('own server', () => {
  let server: Server;
  let host: string;
  let broken = false;
  const store = memoryStore([{ orderId: '77', amount: 50_000_00, status: 'new' }]);

  beforeEach(async () => {
    broken = false;
    const lab = (await labOf()) as ShopAccount;
    server = createServer(async (req, res) => {
      const parts: Buffer[] = [];
      for await (const part of req) parts.push(part as Buffer);
      if (broken) return res.writeHead(500).end('<h1>xato</h1>');
      const answer = await (req.url === '/payme' ? answerPayme : answerClick)(lab, store, { headers: { authorization: req.headers.authorization ?? '' }, body: Buffer.concat(parts).toString() }, new Date());
      res.end(answer.body);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    host = `localhost:${(server.address() as AddressInfo).port}`;
    process.env.LAB_DEV_HOSTS = host;
    resetEnvForTests();
  });
  afterEach(() => {
    server.closeAllConnections();
    server.close();
    delete process.env.LAB_DEV_HOSTS;
    resetEnvForTests();
  });

  it('is saved as one address and gets real requests', async () => {
    const { status } = await call(saveServer, as(owner, { id }, { mode: 'own', baseUrl: `http://${host}/` }, 'PATCH'));
    expect(status).toBe(200);
    expect(await labOf()).toMatchObject({ mode: 'own', paymeUrl: `http://${host}/payme`, clickCompleteUrl: `http://${host}/click/complete` });
    const { data } = await call(check, as(owner, { id }, { provider: 'click', checkMode: 'auto' }));
    expect(data).toEqual({ passed: 15, total: 15 });

    // The server breaks after the transaction was opened: the payment waits and can be finished later.
    const link = await linkFor('payme', '77', '50000');
    const original = store.findTransaction;
    let calls = 0;
    store.findTransaction = async (...args) => {
      if ((calls += 1) === 1) setTimeout(() => (broken = true), 0);
      return original(...args);
    };
    const first = await payWith('payme', link);
    store.findTransaction = original;
    expect(first).toMatchObject({ status: 'created' });
    expect(first.steps.at(-1)).toMatchObject({ ok: false, problem: expect.stringContaining('HTTP 500') });
    broken = false;
    const second = (await call(retry, { params: { id: first.id } })).data;
    expect(second).toMatchObject({ status: 'paid' });
    expect((await call(retry, { params: { id: first.id } })).status).toBe(409);
  });

  it.each([
    ['http://127.0.0.1:9999', 'ADDRESS_BLOCKED'],
    ['http://169.254.169.254', 'ADDRESS_BLOCKED'],
    ['ftp://dokon.uz', 'URL_INVALID'],
    ['https://dokon.uz:22', 'PORT_BLOCKED'],
    ['', 'URL_INVALID'],
  ])('refuses the address %s', async (baseUrl) => {
    const { status, error } = await call(saveServer, as(owner, { id }, { mode: 'own', baseUrl }, 'PATCH'));
    expect(status).toBe(422);
    expect(error?.fields?.baseUrl).toBeTruthy();
    expect((await labOf()).mode).toBe('sample');
  });
});
