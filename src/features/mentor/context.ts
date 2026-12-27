import 'server-only';
import { describeGot } from '@/features/lab/describe';
import type { ScenarioResult } from '@/features/lab/check';
import type { CallProblem, Got, Provider } from '@/features/lab/types';
import type { LabLog } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';
import { formatClock } from '@/lib/time';
import type { LogFacts } from './provider';

const MAX_BODY = 1500;

const cut = (text: string): string => (text.length > MAX_BODY ? `${text.slice(0, MAX_BODY)}…` : text);

function errorCode(log: LabLog): number | null {
  try {
    const body = JSON.parse(log.responseBody) as { error?: unknown } | null;
    const code = Number(log.provider === 'payme' ? (body?.error as { code?: unknown } | null)?.code : body?.error);
    return Number.isInteger(code) && code !== 0 ? code : null;
  } catch {
    return null;
  }
}

/** What can be seen in the entry itself, without knowing what the lab was waiting for. */
function gotFrom(log: LabLog): Got | null {
  if (log.responseStatus === null) return { is: 'problem', problem: (log.error || 'CONNECT_FAILED') as CallProblem };
  if (log.responseStatus !== 200) return { is: 'http', values: { status: log.responseStatus } };
  try {
    JSON.parse(log.responseBody);
  } catch {
    return { is: 'not_json' };
  }
  const code = errorCode(log);
  return code ? { is: 'error', values: { code } } : null;
}

/** The scenario of "check my integration" that failed with this request. */
async function failedScenario(log: LabLog): Promise<ScenarioResult | undefined> {
  if (log.source !== 'check') return undefined;
  const run = await db.labCheckRun.findFirst({
    where: { projectId: log.projectId, provider: log.provider, createdAt: { gte: log.createdAt } },
    orderBy: { createdAt: 'asc' },
    select: { results: true },
  });
  return run ? (JSON.parse(run.results) as ScenarioResult[]).find((result) => result.logId === log.id && result.status === 'fail') : undefined;
}

function lessonFor(kind: LogFacts['kind'], scenario: string, code: number | null, provider: Provider): string {
  if (kind === 'problem') return 'errors.refused';
  if (/^no_auth$|_key$/.test(scenario) || code === -32504) return 'topics.paymeKey';
  if (/_sign$/.test(scenario) || (provider === 'click' && code === -1)) return 'topics.clickSign';
  if (/_amount$/.test(scenario) || code === -31001 || (provider === 'click' && code === -2)) return 'topics.tiyin';
  if (/_repeat$/.test(scenario)) return 'topics.repeat';
  return 'topics.payment';
}

/** The entry with this id, or the newest failed one. Entries of other projects look missing. */
export async function readLog(projectId: string, logId?: string): Promise<LogFacts | null> {
  const log = await db.labLog.findFirst({ where: { projectId, ...(logId ? { id: logId } : { failed: true }) }, orderBy: { createdAt: 'desc' } });
  if (!log) return null;
  const provider = log.provider as Provider;
  const [scenario, account] = await Promise.all([failedScenario(log), db.labAccount.findUnique({ where: { projectId }, select: { accountField: true } })]);
  const texts = scenario && (getMessages().lab.scenarios[provider] as Record<string, { expect: string; why: string; fix: string }>)[scenario.id];
  const got = scenario?.got ?? (log.failed ? gotFrom(log) : null);
  const kind = !log.failed ? 'fine' : log.responseStatus === null ? 'problem' : log.responseStatus === 200 ? 'body' : 'http';
  const field = { field: account?.accountField ?? 'order_id' };
  return {
    id: log.id,
    provider,
    operation: log.operation,
    time: formatClock(log.createdAt),
    kind,
    finding: got ? describeGot(provider, got) : '',
    expect: texts ? format(texts.expect, field) : '',
    why: texts?.why ?? '',
    fix: texts ? format(texts.fix, field) : '',
    lesson: lessonFor(kind, scenario?.id ?? '', errorCode(log), provider),
    request: cut(log.requestBody),
    response: log.responseStatus === null ? '' : `HTTP ${log.responseStatus}\n${cut(log.responseBody)}`,
  };
}
