import 'server-only';
import { randomUUID } from 'node:crypto';
import { env } from '@/config/env';
import type { LabAccount, Prisma } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { getLimit } from '@/lib/limits';
import { sendHttp } from './http';
import { answerClick, answerPayme } from './sample-shop';
import { sampleStore } from './sample-store';
import type { LabReply, ShopAccount, Transport } from './types';

/** Addresses shown in the log when the built-in sample shop answers. */
const SAMPLE_URLS = { paymeUrl: 'namuna-server/payme', clickPrepareUrl: 'namuna-server/click/prepare', clickCompleteUrl: 'namuna-server/click/complete' };

export const shopAccount = (lab: LabAccount): ShopAccount => (lab.mode === 'sample' ? { ...lab, ...SAMPLE_URLS } : lab);

/** Requests to a real server on the internet. */
export const liveTransport: Transport = (call) => sendHttp({ url: call.url, headers: call.headers, body: call.body }, { devHosts: env().LAB_DEV_HOSTS });

/** Requests to the sample shop never leave this process. */
export function sampleTransport(projectId: string, account: ShopAccount): Transport {
  const store = sampleStore(projectId);
  return async (call): Promise<LabReply> => {
    const started = performance.now();
    const { status, body } = await (call.provider === 'payme' ? answerPayme : answerClick)(account, store, call, new Date());
    return { status, body, headers: { 'content-type': 'application/json' }, durationMs: Math.round(performance.now() - started) };
  };
}

const MAX_LOG_BODY = 8000;
const cut = (text: string): string => (text.length > MAX_LOG_BODY ? `${text.slice(0, MAX_LOG_BODY)} …` : text);

export type Recorder = {
  send: Transport;
  /** Id of the newest entry, so a result can point at its request. */
  lastId: () => string | undefined;
  /** Marks the newest entry as an answer the lab did not accept. */
  fail: () => void;
  save: () => Promise<void>;
};

type Origin = { projectId: string; source: 'checkout' | 'check' | 'replay'; paymentId?: string; runId?: string };

/** Writes down every request and answer. Keys never reach the log. */
export function recorder(transport: Transport, origin: Origin): Recorder {
  const entries: Prisma.LabLogCreateManyInput[] = [];
  let clock = 0;
  return {
    async send(call) {
      const headers: Record<string, string> = { ...call.headers, 'user-agent': `${new URL(env().APP_URL).hostname} test lab` };
      const reply = await transport({ ...call, headers });
      // Entries of one run keep their order even when several happen within a millisecond.
      clock = Math.max(clock + 1, Date.now());
      entries.push({
        id: randomUUID(),
        ...origin,
        provider: call.provider,
        operation: call.operation,
        url: call.url,
        auth: call.auth,
        requestHeaders: JSON.stringify({ ...headers, ...(headers.authorization && { authorization: 'Basic ••••••••' }) }),
        requestBody: cut(call.body),
        responseStatus: reply.status ?? null,
        responseHeaders: JSON.stringify(Object.fromEntries(['content-type', 'location'].flatMap((name) => (reply.headers[name] ? [[name, reply.headers[name].slice(0, 500)]] : [])))),
        responseBody: cut(reply.body),
        error: reply.problem ?? '',
        failed: Boolean(reply.problem),
        durationMs: reply.durationMs,
        createdAt: new Date(clock),
      });
      return reply;
    },
    lastId: () => entries.at(-1)?.id,
    fail() {
      const last = entries.at(-1);
      if (last) last.failed = true;
    },
    async save() {
      if (entries.length === 0) return;
      await db.labLog.createMany({ data: entries.splice(0) });
      const keep = await getLimit('labLogsPerProject');
      const [tooOld] = await db.labLog.findMany({ where: { projectId: origin.projectId }, orderBy: { createdAt: 'desc' }, skip: keep, take: 1, select: { createdAt: true } });
      if (tooOld) await db.labLog.deleteMany({ where: { projectId: origin.projectId, createdAt: { lte: tooOld.createdAt } } });
    },
  };
}
