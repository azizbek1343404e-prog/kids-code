import 'server-only';
import { randomBytes, randomInt } from 'node:crypto';
import { env } from '@/config/env';
import { Prisma, type LabAccount, type LabPayment } from '@/generated/prisma/client';
import { randomText } from '@/lib/crypto';
import { db } from '@/lib/db';
import { AppError, fieldError, type ErrorCode } from '@/lib/errors';
import { getLimit } from '@/lib/limits';
import { TIYIN } from '@/lib/money';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';
import { makeTestOrders, runCheck, type ScenarioResult } from './check';
import { resumeCheckout, runCheckout, type CheckoutStep, type Payment } from './checkout';
import { resign } from './click';
import { CallError, checkUrl } from './http';
import { parseClickLink, parsePaymeLink, paymentLink, type ParsedLink } from './links';
import { paymeAuth } from './payme';
import { liveTransport, recorder, sampleTransport, shopAccount } from './recorder';
import { TEST_ORDER_AMOUNT, TEST_ORDER_PREFIX } from './sample-shop';
import type { CheckRequest, ServerInput } from './schema';
import type { AuthKind, Card, LabCall, Provider, Transport } from './types';

// ---------- Keys and server ----------

const newSecrets = () => ({ paymeKey: `test_${randomText(32)}`, clickSecret: `test_${randomText(16)}` });

/** Keys are made once and never expire. A second tap returns the same ones. */
export async function createLab(projectId: string): Promise<LabAccount> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await db.labAccount.upsert({
        where: { projectId },
        create: {
          projectId,
          merchantId: randomBytes(12).toString('hex'),
          clickServiceId: randomInt(10_000, 1_000_000),
          clickMerchantId: randomInt(10_000, 1_000_000),
          ...newSecrets(),
          // The first payment works at once, without choosing or installing anything.
          mode: 'sample',
        },
        update: {},
      });
    } catch (error) {
      // Somebody else got the same random number, or two taps arrived together.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002' || attempt === 4) throw error;
    }
  }
}

export async function requireLab(projectId: string): Promise<LabAccount> {
  const lab = await db.labAccount.findUnique({ where: { projectId } });
  if (!lab) throw new AppError('LAB_NOT_READY');
  return lab;
}

export async function rotateKeys(projectId: string): Promise<void> {
  await requireLab(projectId);
  await db.labAccount.update({ where: { projectId }, data: { ...newSecrets(), rotatedAt: new Date() } });
}

const PATHS = { paymeUrl: '/payme', clickPrepareUrl: '/click/prepare', clickCompleteUrl: '/click/complete' } as const;
type UrlField = keyof typeof PATHS;
const URL_FIELDS = Object.keys(PATHS) as UrlField[];

/** The single address behind the three, when they follow our usual paths. */
export function baseUrlOf(lab: Pick<LabAccount, UrlField>): string {
  const base = lab.paymeUrl.endsWith(PATHS.paymeUrl) ? lab.paymeUrl.slice(0, -PATHS.paymeUrl.length) : '';
  return base && URL_FIELDS.every((field) => lab[field] === base + PATHS[field]) ? base : '';
}

function savedUrl(field: string, raw: string): string {
  try {
    const url = checkUrl(raw, env().LAB_DEV_HOSTS);
    url.hash = '';
    return url.href;
  } catch (error) {
    if (error instanceof CallError) throw fieldError(field, error.problem as ErrorCode);
    throw error;
  }
}

export async function saveServer(projectId: string, input: ServerInput): Promise<void> {
  await requireLab(projectId);
  const data: Prisma.LabAccountUpdateInput = { mode: input.mode };
  if (input.mode === 'own') {
    if (input.baseUrl) {
      const base = savedUrl('baseUrl', input.baseUrl).replace(/\/+$/, '');
      for (const field of URL_FIELDS) data[field] = base + PATHS[field];
    } else {
      const urls = URL_FIELDS.map((field) => [field, input[field] ? savedUrl(field, input[field]) : ''] as const);
      if (urls.every(([, url]) => !url)) throw fieldError('baseUrl', 'URL_INVALID');
      Object.assign(data, Object.fromEntries(urls));
    }
    if (input.accountField) data.accountField = input.accountField;
  }
  await db.labAccount.update({ where: { projectId }, data });
}

function transportFor(lab: LabAccount, provider: Provider): Transport {
  if (lab.mode === 'sample') return sampleTransport(lab.projectId, shopAccount(lab));
  if (!(provider === 'payme' ? lab.paymeUrl : lab.clickPrepareUrl && lab.clickCompleteUrl)) throw new AppError('LAB_ENDPOINT_MISSING');
  return liveTransport;
}

// ---------- Payments ----------

/** The lab's own form: plays the part of the shop and makes a payment link. */
export async function makePaymentLink(projectId: string, input: { provider: Provider; orderId: string; amount: number }): Promise<string> {
  const lab = await requireLab(projectId);
  const amount = input.amount * TIYIN;
  if (lab.mode === 'sample' && !input.orderId.startsWith(TEST_ORDER_PREFIX)) {
    const where = { projectId_orderId: { projectId, orderId: input.orderId } };
    const order = await db.sampleOrder.findUnique({ where });
    // A paid order stays as it is: paying it again shows what a careful shop answers.
    if (!order) await db.sampleOrder.create({ data: { projectId, orderId: input.orderId, amount } });
    else if (order.status === 'new') await db.sampleOrder.update({ where, data: { amount } });
  }
  return paymentLink(input.provider, env().APP_URL, lab, { orderId: input.orderId, amount, returnUrl: `${env().APP_URL}/projects/${projectId}/lab?tab=pay` });
}

/** The next free order number for the form. */
export async function suggestOrderId(projectId: string): Promise<string> {
  const rows = await db.labPayment.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' }, take: 50, select: { orderId: true } });
  const numbers = rows.map((row) => row.orderId).filter((id) => /^\d{1,9}$/.test(id)).map(Number);
  return String(Math.max(1000, ...numbers) + 1);
}

export type Checkout = { lab: LabAccount; projectName: string; ownerId: string; orderId: string; link: ParsedLink };

export async function readCheckout(provider: Provider, raw: string): Promise<{ checkout: Checkout } | { problem: string; field: string }> {
  const parsed = provider === 'payme' ? parsePaymeLink(raw) : parseClickLink(raw);
  if ('problem' in parsed) return { ...parsed, field: 'order_id' };
  const { link } = parsed;
  const lab = await db.labAccount.findUnique({
    where: provider === 'payme' ? { merchantId: link.shop } : { clickServiceId: Number(link.shop) },
    include: { project: { select: { name: true, userId: true } } },
  });
  if (!lab || (provider === 'click' && String(lab.clickMerchantId) !== link.clickMerchantId)) return { problem: 'merchant', field: 'order_id' };
  const orderId = provider === 'payme' ? link.account[lab.accountField] : link.account.order;
  if (!orderId) return { problem: 'account', field: lab.accountField };
  return { checkout: { lab, projectName: lab.project.name, ownerId: lab.project.userId, orderId, link } };
}

export type PayResult = { id: string; provider: Provider; status: string; steps: CheckoutStep[] };

const asRow = (payment: Payment) => {
  const { status, merchantTxn, state, reason, createdTime, performedTime, cancelledTime } = payment;
  return { status, merchantTxn, state, reason, createdTime, performedTime, cancelledTime };
};
const problemOf = (steps: CheckoutStep[]): string => steps.find((step) => step.got)?.got?.is ?? '';

export async function pay(input: { provider: Provider; link: string; card: Card }, address: string): Promise<PayResult> {
  const found = await readCheckout(input.provider, input.link);
  if ('problem' in found) throw new AppError('LAB_BAD_LINK');
  const { lab, orderId, link } = found.checkout;
  await limit('lab-pay-address', address, 200, HOUR);
  await limit('lab-pay', lab.projectId, await getLimit('labPaymentsPerHour'), HOUR);
  const transport = transportFor(lab, input.provider);

  const row = await db.labPayment.create({
    data: {
      projectId: lab.projectId,
      provider: input.provider,
      orderId,
      amount: link.amount,
      card: input.card,
      returnUrl: link.returnUrl,
      externalId: input.provider === 'payme' ? randomBytes(12).toString('hex') : String(randomInt(100_000_000, 2_147_483_647)),
      docId: String(randomInt(100_000_000, 2_147_483_647)),
    },
  });
  return play(lab, row, transport, runCheckout);
}

async function play(lab: LabAccount, row: LabPayment, transport: Transport, run: typeof runCheckout): Promise<PayResult> {
  const log = recorder(transport, { projectId: lab.projectId, source: 'checkout', paymentId: row.id });
  try {
    const { payment, steps } = await run({ account: shopAccount(lab), payment: row, send: log.send, fail: log.fail });
    await db.labPayment.update({ where: { id: row.id }, data: { ...asRow(payment), problem: problemOf(steps) } });
    return { id: row.id, provider: row.provider as Provider, status: payment.status, steps };
  } finally {
    await log.save();
  }
}

/** Finishes a payment whose last request got no proper answer. Whoever has the page open may do it. */
export async function retryPayment(paymentId: string, address: string): Promise<PayResult> {
  await limit('lab-pay-address', address, 200, HOUR);
  const row = await db.labPayment.findUnique({ where: { id: paymentId } });
  if (!row) throw new AppError('NOT_FOUND');
  if (row.status !== 'created') throw new AppError('PAYMENT_CLOSED');
  await limit('lab-pay', row.projectId, await getLimit('labPaymentsPerHour'), HOUR);
  const lab = await requireLab(row.projectId);
  return play(lab, row, transportFor(lab, row.provider as Provider), resumeCheckout);
}

// ---------- Check ----------

export async function checkIntegration(projectId: string, input: CheckRequest): Promise<{ passed: number; total: number }> {
  const lab = await requireLab(projectId);
  const transport = transportFor(lab, input.provider);
  await limit('lab-check', projectId, await getLimit('labChecksPerHour'), HOUR);
  const manual = input.checkMode === 'manual';
  await db.labAccount.update({
    where: { projectId },
    data: { checkMode: input.checkMode, ...(manual && { checkOrders: input.checkOrders.join(', '), checkAmount: input.checkPrice * TIYIN }) },
  });

  const runId = randomText(12);
  const log = recorder(transport, { projectId, source: 'check', runId });
  let results: ScenarioResult[];
  try {
    results = await runCheck({
      provider: input.provider,
      account: shopAccount(lab),
      orders: manual ? input.checkOrders : makeTestOrders(),
      amount: manual ? input.checkPrice * TIYIN : TEST_ORDER_AMOUNT,
      send: log.send,
      lastLogId: log.lastId,
      fail: log.fail,
    });
  } finally {
    await log.save();
  }
  const passed = results.filter((item) => item.status === 'pass').length;
  await db.labCheckRun.create({ data: { projectId, provider: input.provider, total: results.length, passed, results: JSON.stringify(results) } });
  await cleanUp(projectId);
  return { passed, total: results.length };
}

/** Test orders of the sample shop and old results have no value after the run. */
async function cleanUp(projectId: string): Promise<void> {
  const test = { projectId, orderId: { startsWith: TEST_ORDER_PREFIX } };
  await db.sampleTransaction.deleteMany({ where: test });
  await db.sampleOrder.deleteMany({ where: test });
  const old = await db.labCheckRun.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' }, skip: 20, select: { id: true } });
  if (old.length > 0) await db.labCheckRun.deleteMany({ where: { id: { in: old.map((run) => run.id) } } });
}

// ---------- Log ----------

/** Sends an old request again, to the address and with the keys that are saved now. */
export async function replay(projectId: string, logId: string): Promise<string> {
  const entry = await db.labLog.findFirst({ where: { id: logId, projectId } });
  if (!entry) throw new AppError('NOT_FOUND');
  const lab = await requireLab(projectId);
  const provider = entry.provider as Provider;
  const transport = transportFor(lab, provider);
  await limit('lab-replay', projectId, 120, HOUR);

  const account = shopAccount(lab);
  const auth = entry.auth as AuthKind;
  const { authorization: _masked, 'user-agent': _agent, ...headers } = JSON.parse(entry.requestHeaders) as Record<string, string>;
  const call: LabCall = {
    provider,
    operation: entry.operation,
    auth,
    url: provider === 'payme' ? account.paymeUrl : entry.operation === 'Complete' ? account.clickCompleteUrl : account.clickPrepareUrl,
    headers: { ...headers, ...(provider === 'payme' && paymeAuth(account, auth)) },
    body: provider === 'click' && auth === 'valid' ? resign(entry.requestBody, account.clickSecret) : entry.requestBody,
  };
  const log = recorder(transport, { projectId, source: 'replay', ...(entry.paymentId && { paymentId: entry.paymentId }) });
  const reply = await log.send(call);
  if (reply.problem || reply.status !== 200) log.fail();
  const id = log.lastId() ?? '';
  await log.save();
  return id;
}

export async function clearLogs(projectId: string): Promise<void> {
  await db.labLog.deleteMany({ where: { projectId } });
}
