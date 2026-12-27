import 'server-only';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { getMessages } from '@/lib/i18n';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';
import { uzbekLetters } from '@/lib/typography';
import type { ReportInput, ReportKind } from './schema';

export type ReportTarget = { id: string; name: string; back: string; quote?: string };

/** Only things the reporter can see can be reported: public pages, and answers the mentor gave to this person. */
export async function reportTarget(kind: ReportKind, id: string, userId: string | null): Promise<ReportTarget | null> {
  if (kind === 'mentor') {
    const answer = userId ? await db.mentorMessage.findFirst({ where: { id, userId, role: 'mentor' }, select: { content: true } }) : null;
    return answer && { id, name: getMessages().mentor.name, back: '/mentor', quote: answer.content };
  }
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
  const target = await reportTarget(input.kind, input.targetId, reporterId);
  if (!target) throw new AppError('NOT_FOUND');
  await db.report.create({ data: { ...input, reporterId, quote: target.quote ?? '' } });
}
