import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/icon';
import { Card, CardTitle, EmptyState, Notice, Pill, Progress, Tabs, type PillTone } from '@/components/ui/surface';
import type { LabAccount } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';
import { formatSom, TIYIN } from '@/lib/money';
import { formatDateTime } from '@/lib/time';
import type { ScenarioResult } from '../check';
import { describeGot } from '../describe';
import { CheckForm } from '../forms';
import type { Provider } from '../types';

const LOOK: Record<ScenarioResult['status'], { tone: PillTone; icon: IconName }> = { pass: { tone: 'green', icon: 'check' }, fail: { tone: 'red', icon: 'x' }, skip: { tone: 'neutral', icon: 'minus' } };

type ScenarioText = { title: string; expect: string; why: string; fix: string };

export async function CheckTab({ lab, provider }: { lab: LabAccount; provider: Provider }) {
  const { lab: t } = getMessages();
  const { projectId } = lab;
  const base = `/projects/${projectId}/lab`;
  const run = await db.labCheckRun.findFirst({ where: { projectId, provider }, orderBy: { createdAt: 'desc' } });
  const results = run ? (JSON.parse(run.results) as ScenarioResult[]) : [];
  const texts = t.scenarios[provider] as Record<string, ScenarioText>;
  const firstFailed = results.find((item) => item.status === 'fail')?.id;

  return (
    <div className="space-y-5">
      <Card className="space-y-5">
        <div className="space-y-2">
          <CardTitle icon="shield">{t.check.title}</CardTitle>
          <p className="text-muted">{t.check.text}</p>
        </div>
        <Tabs label={t.providerLabel} current={provider} items={(['payme', 'click'] as const).map((key) => ({ key, label: t.providers[key], href: `${base}?tab=check&provider=${key}` }))} />
        <CheckForm
          key={provider}
          projectId={projectId}
          provider={provider}
          ran={run !== null}
          saved={{ mode: lab.checkMode, orders: lab.checkOrders, price: formatSom(lab.checkAmount - (lab.checkAmount % TIYIN)) }}
          t={{
            start: t.check.start, again: t.check.again, busy: t.check.busy, settings: t.check.settings, mode: t.check.mode, auto: t.check.auto, autoText: t.check.autoText,
            manual: t.check.manual, manualText: t.check.manualText, orders: t.check.orders, ordersHint: t.check.ordersHint, price: t.check.price,
          }}
        />
      </Card>

      {!run ? (
        <EmptyState icon="play" title={t.check.empty} text={t.check.emptyText} />
      ) : (
        <section aria-labelledby="score" className="space-y-4">
          <div className="space-y-2.5">
            <h2 id="score" className="text-lg">{format(t.check.score, { passed: run.passed, total: run.total })}</h2>
            <Progress value={run.passed} max={run.total} label={format(t.check.score, { passed: run.passed, total: run.total })} />
            <p className="text-sm text-dim">{format(t.check.when, { time: formatDateTime(run.createdAt) })}</p>
          </div>
          <Notice tone={run.passed === run.total ? 'success' : 'warning'}>{run.passed === run.total ? t.check.allPassed : t.check.someFailed}</Notice>
          {(['fail', 'skip', 'pass'] as const).map((status) => {
            const group = results.filter((item) => item.status === status);
            if (group.length === 0) return null;
            return (
              <details key={status} open={status === 'fail'} className="group/list space-y-2.5">
                <summary className="flex min-h-12 items-center gap-2.5 font-semibold">
                  <Icon name="plus" className="size-5 text-dim group-open/list:rotate-45" />
                  {`${t.check.groups[status]}: ${group.length}`}
                </summary>
                <ul className="space-y-2.5 pt-1">
                  {group.map((result) => <li key={result.id}><Scenario result={result} open={result.id === firstFailed} provider={provider} texts={texts} accountField={lab.accountField} logHref={result.logId && `${base}?tab=log&log=${result.logId}`} mentorHref={result.status === 'fail' && result.logId ? `/mentor?project=${lab.projectId}&log=${result.logId}` : undefined} /></li>)}
                </ul>
              </details>
            );
          })}
        </section>
      )}
    </div>
  );
}

type ScenarioProps = { result: ScenarioResult; open: boolean; provider: Provider; texts: Record<string, ScenarioText>; accountField: string; logHref?: string; mentorHref?: string };

function Scenario({ result, open, provider, texts, accountField, logHref, mentorHref }: ScenarioProps) {
  const { check: t, log } = getMessages().lab;
  const text = texts[result.id];
  if (!text) return null;
  const look = LOOK[result.status];
  return (
    <details open={open} className="group glass overflow-hidden" data-scenario={result.id} data-status={result.status}>
      <summary className="flex min-h-13 items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1 font-medium">{text.title}</span>
        <Pill tone={look.tone} icon={look.icon}>{t.statuses[result.status]}</Pill>
        <Icon name="plus" className="size-5 text-dim group-open:rotate-45" />
      </summary>
      <dl className="space-y-3.5 border-t border-line px-4 py-4">
        <Row label={t.expected}>{text.expect}</Row>
        {result.got && <Row label={t.got} strong>{describeGot(provider, result.got)}</Row>}
        {result.status === 'skip' && <Row label={t.got}>{result.waitsFor ? format(t.waitsFor, { title: texts[result.waitsFor]?.title ?? '' }) : t.stopped}</Row>}
        <Row label={t.why}>{text.why}</Row>
        <Row label={t.fix}>{format(text.fix, { field: accountField })}</Row>
      </dl>
      {logHref && (
        <div className="flex flex-wrap gap-x-6 px-4 pb-3">
          <Link href={logHref} className="inline-flex min-h-11 items-center gap-2 font-medium text-lime underline underline-offset-4"><Icon name="list" /> {t.log}</Link>
          {mentorHref && <Link href={mentorHref} className="inline-flex min-h-11 items-center gap-2 font-medium text-lime underline underline-offset-4"><Icon name="chat" /> {log.askMentor}</Link>}
        </div>
      )}
    </details>
  );
}

function Row({ label, children, strong }: { label: string; children: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-dim">{label}</dt>
      <dd className={strong ? 'font-medium text-red' : undefined}>{children}</dd>
    </div>
  );
}
