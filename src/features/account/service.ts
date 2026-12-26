import 'server-only';
import { hash, verify } from '@node-rs/argon2';
import { env } from '@/config/env';
import { removingFiles } from '@/features/hosting/storage';
import { Prisma } from '@/generated/prisma/client';
import { isTooYoung } from '@/lib/age';
import { randomToken, sha256 } from '@/lib/crypto';
import { db } from '@/lib/db';
import { AppError, fieldError } from '@/lib/errors';
import { format, getMessages } from '@/lib/i18n';
import { sendMail } from '@/lib/mail';
import { clearLimit, limit } from '@/lib/rate-limit';
import { createSession, type CookieToSet, type SessionUser } from '@/lib/session';
import { HOUR, MINUTE } from '@/lib/time';
import { isReservedNickname, passwordProblem, type SignUpInput } from './schema';

const RESET_MINUTES = 60;

function checkPassword(password: string, personal: string[]): void {
  const problem = passwordProblem(password, personal);
  if (problem) throw fieldError('password', problem);
}

export async function signUp(input: SignUpInput, address: string): Promise<CookieToSet> {
  await limit('signup', address, 10, HOUR);
  if (isTooYoung(input.birthYear)) throw fieldError('birthYear', 'TOO_YOUNG', { age: env().MIN_AGE });
  if (isReservedNickname(input.nickname)) throw fieldError('nickname', 'NICKNAME_RESERVED');
  checkPassword(input.password, [input.nickname, input.email]);

  const nicknameKey = input.nickname.toLowerCase();
  const passwordHash = await hash(input.password);
  try {
    const user = await db.user.create({
      data: { nickname: input.nickname, nicknameKey, email: input.email, birthYear: input.birthYear, passwordHash },
    });
    return await createSession(user.id);
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    // The unique index decided; ask which field it was so the message is right on every database.
    const sameEmail = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
    throw sameEmail ? fieldError('email', 'EMAIL_TAKEN') : fieldError('nickname', 'NICKNAME_TAKEN');
  }
}

let decoy: Promise<string> | undefined;

export async function logIn(email: string, password: string, address: string): Promise<CookieToSet> {
  await limit('login-address', address, 50, 15 * MINUTE);
  await limit('login-email', email, 10, 15 * MINUTE);
  const user = await db.user.findUnique({ where: { email } });
  // An unknown email costs the same time as a wrong password, so response time reveals nothing.
  const stored = user?.passwordHash ?? (await (decoy ??= hash(randomToken())));
  const correct = await verify(stored, password);
  if (!user || !correct) throw new AppError('WRONG_CREDENTIALS');
  if (user.status !== 'active') throw new AppError('ACCOUNT_BLOCKED');
  await clearLimit('login-email', email);
  return createSession(user.id);
}

/** Always looks the same from outside, whether or not the account exists. */
export async function requestReset(email: string, address: string): Promise<void> {
  await limit('forgot-address', address, 10, HOUR);
  await limit('forgot-email', email, 3, HOUR);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.status !== 'active') return;
  const token = randomToken();
  await db.passwordReset.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_MINUTES * MINUTE) } });
  const { reset } = getMessages().emails;
  await sendMail({
    to: user.email,
    subject: reset.subject,
    text: format(reset.text, { nickname: user.nickname, link: `${env().APP_URL}/reset-password?token=${token}` }),
  });
}

export async function isResetTokenValid(token: string): Promise<boolean> {
  const row = await db.passwordReset.findUnique({ where: { tokenHash: sha256(token) } });
  return Boolean(row && !row.usedAt && row.expiresAt > new Date());
}

export async function resetPassword(token: string, password: string, address: string): Promise<CookieToSet> {
  await limit('reset', address, 20, HOUR);
  const row = await db.passwordReset.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!row || row.usedAt || row.expiresAt <= new Date() || row.user.status !== 'active') throw new AppError('RESET_INVALID');
  checkPassword(password, [row.user.nickname, row.user.email]);
  const passwordHash = await hash(password);
  await db.$transaction(async (tx) => {
    // Two clicks at the same moment: only the first one may use the link.
    const used = await tx.passwordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count !== 1) throw new AppError('RESET_INVALID');
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: row.userId } });
    await tx.passwordReset.deleteMany({ where: { userId: row.userId, usedAt: null } });
  });
  await clearLimit('login-email', row.user.email);
  return createSession(row.userId);
}

async function confirmPassword(user: SessionUser, password: string, field: string): Promise<void> {
  await limit('confirm-password', user.id, 10, 15 * MINUTE);
  if (!(await verify(user.passwordHash, password))) throw fieldError(field, 'PASSWORD_WRONG');
}

export async function changePassword(user: SessionUser, current: string, password: string): Promise<void> {
  await confirmPassword(user, current, 'current');
  checkPassword(password, [user.nickname, user.email]);
  const passwordHash = await hash(password);
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId: user.id, id: { not: user.sessionId } } }),
  ]);
}

export async function deleteAccount(user: SessionUser, password: string): Promise<void> {
  await confirmPassword(user, password, 'password');
  // Every table that belongs to a person is connected with onDelete: Cascade. Files of sites are on the disk.
  await removingFiles({ version: { site: { project: { userId: user.id } } } }, () => db.user.delete({ where: { id: user.id } }));
}

/** Everything stored about the person, without secrets that only protect the account. */
export async function exportAccount(userId: string): Promise<Record<string, unknown>> {
  const data = await db.user.findUniqueOrThrow({
    where: { id: userId },
    omit: { passwordHash: true, nicknameKey: true },
    include: {
      consent: { omit: { tokenHash: true } },
      projects: {
        include: {
          lab: true,
          payments: true,
          logs: true,
          checkRuns: true,
          sampleOrders: true,
          sampleTransactions: true,
          site: { include: { versions: { omit: { previewTokenHash: true }, include: { files: { omit: { sha256: true } } } } } },
        },
      },
      catalogSaves: { include: { item: { select: { slug: true, name: true } } } },
      reports: true,
      mentorMessages: true,
      mentorUsage: true,
      progress: true,
      badges: true,
      portfolio: true,
      sessions: { select: { createdAt: true, expiresAt: true } },
    },
  });
  return { exportedAt: new Date().toISOString(), ...data };
}
