import { ButtonLink, buttonClass } from '@/components/ui/button';
import { CopyValue } from '@/components/ui/copy';
import { ActionButton } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Card, CardTitle, Notice, Pill } from '@/components/ui/surface';
import { env } from '@/config/env';
import { mayUsePublicFeatures } from '@/features/consent/service';
import { Door } from '@/features/projects/door';
import type { Site, SiteVersion } from '@/generated/prisma/client';
import { format, getMessages } from '@/lib/i18n';
import { getLimit } from '@/lib/limits';
import { formatDateTime } from '@/lib/time';
import type { Findings } from '../inspect';
import { PreviewButton } from '../preview';
import { ChangeAddress, PublishForm } from '../publish-form';
import { inspectVersion, siteUrl } from '../service';
import { slugFrom } from '../slug';

type Props = { project: { id: string; name: string }; site: (Site & { versions: SiteVersion[] }) | null; user: { id: string; birthYear: number } };

const sizeText = (bytes: number): string => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

function FindingsNotice({ findings: { missing, warnings } }: { findings: Findings }) {
  const t = getMessages().hosting.findings;
  if (missing.length + warnings.length === 0) return null;
  return (
    <Notice tone="warning" title={t.title}>
      <ul className="list-disc space-y-2 pl-5">
        {warnings.map((name) => <li key={name}>{t.warnings[name]}</li>)}
        {missing.map(({ page, link, similar }) => <li key={link} className="break-words">{format(similar ? t.similar : t.missing, { page, link, similar: similar ?? '' })}</li>)}
      </ul>
    </Notice>
  );
}

/** The version that can go online next, with everything needed to decide. */
async function NextVersion({ project, site, version, user }: Props & { site: Site; version: SiteVersion }) {
  const { hosting: t } = getMessages();
  const [findings, allowed] = await Promise.all([inspectVersion(version.id), mayUsePublicFeatures(user)]);
  const isDraft = !version.publishedAt;
  const publishPath = `/api/projects/${project.id}/site/publish`;
  return (
    <section aria-labelledby="next-version" className="glass space-y-5 border-lime/45 p-5 sm:p-6">
      <div className="space-y-2">
        <h2 id="next-version" className="text-xl">{isDraft ? t.draft.title : t.draft.offlineTitle}</h2>
        <p className="text-muted">{isDraft ? t.draft.text : t.draft.offlineText}</p>
        <p className="text-sm text-dim">{format(t.draft.facts, { files: version.fileCount, size: sizeText(version.totalBytes) })}</p>
      </div>
      <FindingsNotice findings={findings} />
      <PreviewButton path={`/api/projects/${project.id}/site/preview`} body={{ versionId: version.id }} t={t.preview} />
      {site.status === 'taken_down' ? null
      : !allowed ? (
        <Notice tone="info" title={t.publish.consentTitle}>
          <p>{format(t.publish.consentText, { age: env().CONSENT_AGE })}</p>
          <ButtonLink href="/settings#consent" variant="secondary" small className="mt-3">{t.publish.consentAction}</ButtonLink>
        </Notice>
      ) : site.slug ? (
        <ActionButton label={site.status === 'live' ? t.publish.update : t.publish.submit} path={publishPath} body={{ versionId: version.id }} icon="globe" variant="primary" full doneText={t.publish.done} />
      ) : (
        <PublishForm projectId={project.id} versionId={version.id} slug={slugFrom(project.name)} host={env().SITES_HOST} t={t.publish} />
      )}
    </section>
  );
}

export async function MainTab({ project, site, user }: Props) {
  const { hosting: t } = getMessages();
  const base = `/projects/${project.id}/site`;
  if (!site || site.versions.length === 0) {
    return (
      <section aria-labelledby="start-title" className="space-y-4">
        <h2 id="start-title" className="text-xl">{t.start.title}</h2>
        <p className="text-muted">{t.start.text}</p>
        <Door href={`${base}?tab=editor`} icon="code" title={t.start.write.title} text={t.start.write.text} />
        <Door href={`${base}?tab=zip`} icon="upload" title={t.start.zip.title} text={t.start.zip.text} />
      </section>
    );
  }

  const api = `/api/projects/${project.id}/site`;
  const isLive = site.status === 'live';
  const published = site.versions.filter((version) => version.publishedAt);
  const current = published.find((version) => version.id === site.liveVersionId);
  const next = site.versions.find((version) => !version.publishedAt) ?? (isLive ? undefined : current);
  const url = site.slug && siteUrl(site.slug);
  return (
    <div className="space-y-5">
      {site.status === 'taken_down' && (
        <Notice tone="error" title={t.takenDown.title}>
          <p>{format(t.takenDown.text, { reason: site.takedownReason })}</p>
          <p className="mt-2">{t.takenDown.next}</p>
        </Notice>
      )}
      {next && <NextVersion project={project} site={site} version={next} user={user} />}
      {isLive && url && current && (
        <Card className="space-y-5">
          <CardTitle icon="globe">{t.live.title}</CardTitle>
          <CopyValue label={t.live.address} value={url} />
          <ButtonLink href={url} external icon="external" full variant={next ? 'secondary' : 'primary'}>{t.live.open}</ButtonLink>
          <p className="text-sm text-dim">{t.live.note}</p>
          <div className="-mx-4 flex flex-wrap gap-1">
            <ChangeAddress projectId={project.id} versionId={current.id} slug={site.slug ?? ''} host={env().SITES_HOST} t={t.publish} />
            <ActionButton label={t.unpublish.label} path={`${api}/unpublish`} variant="ghost" icon="x" small doneText={t.unpublish.done} confirm={t.unpublish} />
          </div>
        </Card>
      )}
      {published.length > 0 && (
        <Card className="space-y-4">
          <CardTitle icon="clock">{t.versions.title}</CardTitle>
          <ul className="divide-y divide-line">
            {published.map((version) => (
              <li key={version.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="text-base">{format(t.versions.number, { number: version.number })}</h3>
                  {version === current && <Pill tone={isLive ? 'green' : 'neutral'}>{isLive ? t.versions.now : t.versions.last}</Pill>}
                </div>
                <p className="text-sm text-dim">
                  {`${formatDateTime(version.publishedAt ?? version.createdAt)} · ${version.source === 'zip' ? t.versions.zip : t.versions.editor} · ${format(t.draft.facts, { files: version.fileCount, size: sizeText(version.totalBytes) })}`}
                </p>
                <div className="flex flex-wrap gap-2">
                  <PreviewButton path={`${api}/preview`} body={{ versionId: version.id }} t={t.preview} small />
                  {isLive && version !== current && (
                    <ActionButton
                      label={t.versions.back}
                      path={`${api}/publish`}
                      body={{ versionId: version.id }}
                      icon="back"
                      small
                      doneText={format(t.versions.backDone, { number: version.number })}
                      confirm={{ ...t.versions.backConfirm, title: format(t.versions.backConfirm.title, { number: version.number }) }}
                    />
                  )}
                  <a href={`${api}/download?version=${version.id}`} download className={buttonClass({ variant: 'ghost', small: true })}>
                    <Icon name="download" />
                    {t.versions.download}
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-sm text-dim">{format(t.versions.hint, { count: await getLimit('versionsPerSite') })}</p>
        </Card>
      )}
      <div className="flex justify-end">
        <ActionButton label={t.remove.label} path={api} method="DELETE" variant="danger" icon="trash" small doneText={t.remove.done} confirm={t.remove} />
      </div>
    </div>
  );
}
