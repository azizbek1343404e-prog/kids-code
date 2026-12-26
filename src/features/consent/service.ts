import 'server-only';
import { env } from '@/config/env';
import type { ParentConsent } from '@/generated/prisma/client';
import { needsConsent } from '@/lib/age';
import { randomToken, sha256 } from '@/lib/crypto';
import { db } from '@/lib/db';
import { AppError, fieldError } from '@/lib/errors';
import { format, getMessages } from '@/lib/i18n';
import { sendMail } from '@/lib/mail';
import { limit } from '@/lib/rate-limit';
import { DAY, HOUR } from '@/lib/time';
import { sameMailbox } from '@/features/account/schema';

/** Raise this when the text a parent agrees to changes in meaning. */
const TEXT_VERSION = 1;

export type ConsentStatus = 'none' | 'pending' | 'granted' | 'declined' | 'withdrawn';
export type Decision = 'grant' | 'decline' | 'withdraw';

type Person = { id: string; birthYear: number };

/** Public features: publishing a site or portfolio, and the outside AI provider. */
export async function mayUsePublicFeatures(user: Person): Promise<boolean> {
  if (!needsConsent(user.birthYear)) return true;
  const consent = await db.parentConsent.findUnique({ where: { userId: user.id }, select: { status: true } });
  return consent?.status === 'granted';
}

export async function requirePublicFeatures(user: Person): Promise<void> {
  if (!(await mayUsePublicFeatures(user))) throw new AppError('CONSENT_REQUIRED');
}

export async function consentState(user: Person): Promise<{ needed: boolean; status: ConsentStatus; parentEmail: string }> {
  const consent = await db.parentConsent.findUnique({ where: { userId: user.id } });
  return { needed: needsConsent(user.birthYear), status: (consent?.status as ConsentStatus | undefined) ?? 'none', parentEmail: consent?.parentEmail ?? '' };
}

export async function requestConsent(user: Person & { nickname: string; email: string }, parentEmail: string): Promise<void> {
  if (!needsConsent(user.birthYear)) throw new AppError('CONFLICT');
  if (sameMailbox(parentEmail, user.email)) throw fieldError('parentEmail', 'PARENT_EMAIL_OWN');
  const current = await db.parentConsent.findUnique({ where: { userId: user.id } });
  if (current?.status === 'granted') throw new AppError('CONFLICT');
  await limit('consent-user', user.id, 3, DAY);
  // Protects strangers: nobody can be flooded with requests from many accounts.
  await limit('consent-parent', parentEmail, 5, DAY);

  const token = randomToken();
  const data = { parentEmail, status: 'pending', tokenHash: sha256(token), textVersion: TEXT_VERSION, requestedAt: new Date(), decidedAt: null };
  await db.parentConsent.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  const { consent } = getMessages().emails;
  await sendMail({
    to: parentEmail,
    subject: consent.subject,
    text: format(consent.text, { nickname: user.nickname, link: `${env().APP_URL}/consent/${token}` }),
  });
}

export async function findConsent(token: string): Promise<(ParentConsent & { user: { nickname: string } }) | null> {
  return db.parentConsent.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { select: { nickname: true } } } });
}

/** Closes everything the person has made public. */
export async function hidePublicContent(userId: string): Promise<void> {
  await db.$transaction([
    db.site.updateMany({ where: { status: 'live', project: { userId } }, data: { status: 'draft' } }),
    db.portfolio.updateMany({ where: { userId }, data: { isPublic: false } }),
  ]);
}

export async function decideConsent(token: string, decision: Decision, address: string): Promise<ConsentStatus> {
  await limit('consent-decide', address, 30, HOUR);
  const consent = await findConsent(token);
  if (!consent) throw new AppError('CONSENT_INVALID');
  const status: ConsentStatus = decision === 'grant' ? 'granted' : decision === 'decline' ? 'declined' : 'withdrawn';
  await db.parentConsent.update({ where: { id: consent.id }, data: { status, decidedAt: new Date() } });
  if (status !== 'granted') await hidePublicContent(consent.userId);
  return status;
}
