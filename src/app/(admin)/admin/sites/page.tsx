import type { Metadata } from 'next';
import { Button, ButtonLink } from '@/components/ui/button';
import { ActionButton } from '@/components/ui/dialog';
import { Card, Pill, Tabs } from '@/components/ui/surface';
import { AdminHeader } from '@/features/admin/tabs';
import { PreviewButton } from '@/features/hosting/preview';
import { siteUrl } from '@/features/hosting/service';
import { TakeDown } from '@/features/hosting/take-down';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';
import { formatDateTime } from '@/lib/time';

export const generateMetadata = (): Metadata => ({ title: getMessages().admin.tabs.sites });

const STATUSES = ['live', 'taken_down'] as const;
const PAGE_SIZE = 50;

export default async function AdminSitesPage({ searchParams }: PageProps<'/admin/sites'>) {
  const query = await searchParams;
  const status = STATUSES.find((name) => name === query.status) ?? 'live';
  const search = typeof query.q === 'string' ? query.q.trim().toLowerCase().slice(0, 60) : '';
  const sites = await db.site.findMany({
    where: { status, ...(search && { slug: { contains: search } }) },
    orderBy: { publishedAt: 'desc' },
    take: PAGE_SIZE,
    include: { project: { select: { user: { select: { nickname: true } } } } },
  });
  const reports = await db.report.groupBy({ by: ['targetId'], where: { kind: 'site', status: 'open', targetId: { in: sites.map((site) => site.id) } }, _count: true });
  const { admin, hosting } = getMessages();
  const t = admin.sites;
  return (
    <div className="space-y-5">
      <AdminHeader current="sites" />
      <p className="text-muted">{t.lead}</p>
      <Tabs label={t.filters.label} current={status} items={STATUSES.map((key) => ({ key, label: t.filters[key], href: `/admin/sites?status=${key}` }))} />
      <form action="/admin/sites" className="flex gap-2">
        <input type="hidden" name="status" value={status} />
        <input type="search" name="q" defaultValue={search} aria-label={t.search} placeholder={t.search} className="control" />
        <Button type="submit" variant="secondary" icon="search">{t.find}</Button>
      </form>
      {sites.length === 0 && <p className="text-muted">{t.empty}</p>}
      <ul className="space-y-3">
        {sites.map((site) => {
          const open = reports.find((report) => report.targetId === site.id)?._count ?? 0;
          return (
            <Card as="li" key={site.id} className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 className="font-mono text-base break-all">{site.slug}</h2>
                {open > 0 && <Pill tone="amber" icon="flag">{format(t.reports, { count: open })}</Pill>}
              </div>
              <p className="text-sm text-dim">
                {format(t.owner, { nickname: site.project.user.nickname })}
                {site.publishedAt && ` · ${format(t.published, { date: formatDateTime(site.publishedAt) })}`}
              </p>
              {site.takedownReason && <p className="text-muted">{format(t.reason, { reason: site.takedownReason })}</p>}
              <div className="flex flex-wrap gap-2">
                {site.status === 'live' ? (
                  <>
                    <ButtonLink href={siteUrl(site.slug ?? '')} external icon="external" variant="secondary" small>{t.open}</ButtonLink>
                    <TakeDown siteId={site.id} title={format(t.takeDownTitle, { slug: site.slug ?? '' })} t={{ takeDown: t.takeDown, takeDownText: t.takeDownText, reasonLabel: t.reasonLabel, reasonHint: t.reasonHint, stopped: t.stopped }} />
                  </>
                ) : (
                  <>
                    <PreviewButton path={`/api/admin/sites/${site.id}/preview`} t={hosting.preview} small />
                    <ActionButton label={t.restore} path={`/api/admin/sites/${site.id}`} method="PATCH" body={{ action: 'restore' }} icon="check" small doneText={t.restored} confirm={t.restoreConfirm} />
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </ul>
      {sites.length === PAGE_SIZE && <p className="text-sm text-dim">{format(t.more, { count: PAGE_SIZE })}</p>}
    </div>
  );
}
