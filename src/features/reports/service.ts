import 'server-only';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';
import { uzbekLetters } from '@/lib/typography';
import type { ReportInput, ReportKind } from './schema';

export type ReportTarget = { id: string; name: string; back: string };

/** Only things everybody can see can be reported; anything else looks missing. */
export async function reportTarget(kind: ReportKind, id: string): Promise<ReportTarget | null> {
  if (kind === 'catalog') {
    const item = await db.catalogItem.findFirst({ where: { id, hidden: false }, select: { slug: true, name: true } });
    return item && { id, name: uzbekLetters(item.name), back: `/catalog/${item.slug}` };
  }
  if (kind === 'site') {
    const site = await db.site.findFirst({ where: { id, status: 'live' }, select: { slug: true } });
    return site?.slug ? { id, name: site.slug, back: '/' } : null;
  }
  const portfolio = await db.portfolio.findFirst({ where: { userId: id, isPublic: true, user: { status: 'active' } }, select: { user: { select: { nickname: true } } } });
  return portfolio && { id, name: portfolio.user.nickname, back: `/u/${portfolio.user.nickname}` };
}

export async function createReport(input: ReportInput, reporterId: string | null, address: string): Promise<void> {
  await limit('report', address, 10, HOUR);
  if (!(await reportTarget(input.kind, input.targetId))) throw new AppError('NOT_FOUND');
  await db.report.create({ data: { ...input, reporterId } });
}
