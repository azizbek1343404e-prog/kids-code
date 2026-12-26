import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { CodeBlock, CopyValue } from '@/components/ui/copy';
import { Card, CardTitle, Notice, Tabs } from '@/components/ui/surface';
import { env } from '@/config/env';
import type { LabAccount } from '@/generated/prisma/client';
import { format, getMessages } from '@/lib/i18n';
import { EXAMPLE_PORT, exampleCode, EXAMPLES, type ExampleKind, type ExampleLanguage } from '../examples';

export async function ExamplesTab({ lab, language, kind }: { lab: LabAccount; language: ExampleLanguage; kind: ExampleKind }) {
  const { examples: t } = getMessages().lab;
  const base = `/projects/${lab.projectId}/lab`;
  const { file, run } = EXAMPLES[language][kind];
  const code = await exampleCode(language, kind, lab);
  const local = env().LAB_DEV_HOSTS.length > 0;
  return (
    <div className="space-y-5">
      <Card className="space-y-5">
        <div className="space-y-2">
          <CardTitle icon="code">{t.title}</CardTitle>
          <p className="text-muted">{t.text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Tabs label={t.language} current={language} items={(['python', 'node'] as const).map((key) => ({ key, label: LANGUAGE_NAMES[key], href: `${base}?tab=examples&lang=${key}&kind=${kind}` }))} />
          <Tabs label={t.kind} current={kind} items={(['site', 'bot'] as const).map((key) => ({ key, label: t[key], href: `${base}?tab=examples&lang=${language}&kind=${key}` }))} />
        </div>
        <CodeBlock code={code} title={file} copyLabel={t.copy} className="max-h-104 overflow-y-auto" />
        <ButtonLink href={`/api/projects/${lab.projectId}/lab/example?lang=${language}&kind=${kind}`} download variant="secondary" icon="download">{t.download}</ButtonLink>
        <Notice tone="warning">{t.keysNote}</Notice>
      </Card>

      <Card className="space-y-5">
        <CardTitle icon="play">{t.stepsTitle}</CardTitle>
        <ol className="space-y-5">
          <Step number={1}><p>{format(t.steps.save, { file })}</p></Step>
          {kind === 'bot' && <Step number={2}><p>{t.steps.token}</p></Step>}
          <Step number={kind === 'bot' ? 3 : 2}><p>{t.steps.run}</p><CopyValue value={run} /></Step>
          <Step number={kind === 'bot' ? 4 : 3}>
            {local ? (
              <><p>{t.steps.local}</p><CopyValue value={`http://${env().LAB_DEV_HOSTS[0]}`} /></>
            ) : (
              <><p>{t.steps.public}</p><CopyValue value={`cloudflared tunnel --url http://localhost:${EXAMPLE_PORT}`} /><p className="text-sm text-muted">{t.steps.publicNote}</p></>
            )}
          </Step>
          <Step number={kind === 'bot' ? 5 : 4}><p>{t.steps.connect}</p><ButtonLink href={base} variant="secondary" small>{t.connectAction}</ButtonLink></Step>
          <Step number={kind === 'bot' ? 6 : 5}><p>{t.steps.check}</p><ButtonLink href={`${base}?tab=check`} variant="secondary" small>{t.checkAction}</ButtonLink></Step>
        </ol>
      </Card>
      <Notice title={t.phoneTitle}>{t.phone}</Notice>
    </div>
  );
}

const LANGUAGE_NAMES: Record<ExampleLanguage, string> = { python: 'Python', node: 'Node.js' };

function Step({ number, children }: { number: number; children: ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-lime/50 bg-lime/10 font-semibold text-lime">{number}</span>
      <div className="min-w-0 flex-1 space-y-2.5 pt-0.5">{children}</div>
    </li>
  );
}
