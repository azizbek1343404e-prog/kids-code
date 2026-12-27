import 'server-only';
import { env } from '@/config/env';
import { HELP_LINES } from '@/config/help';
import { mayUsePublicFeatures } from '@/features/consent/service';
import { ownedProject } from '@/features/projects/service';
import type { MentorMessage } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { format, getMessages } from '@/lib/i18n';
import { getLimit } from '@/lib/limits';
import { hidePersonal, hideValues, type PersonalKind } from '@/lib/personal';
import { limit } from '@/lib/rate-limit';
import type { SessionUser } from '@/lib/session';
import { localDay, localMonth, MINUTE } from '@/lib/time';
import { anthropicMentor, describeFailure, wasFree } from './anthropic';
import { readLog } from './context';
import { demoMentor, quickReplies } from './demo';
import type { LessonState, MentorAnswer, MentorRequest } from './provider';
import { checkSafety } from './safety';
import { KEPT_MESSAGES, type MentorInput } from './schema';

const SENT_MESSAGES = 8;
const SENT_NOTES = 2000;
const MICRO = 1_000_000;

export type MessageView = {
  id: string;
  role: 'user' | 'mentor';
  text: string;
  /** Buttons that make sense while this is the last message. */
  quick: string[];
  /** False for a message that was not stored. */
  stored: boolean;
};

const mask = (kind: PersonalKind): string => {
  const { hidden } = getMessages().mentor;
  return format(hidden.mask, { what: hidden.kinds[kind] });
};

function readState(json: string): LessonState | null {
  return json ? (JSON.parse(json) as LessonState) : null;
}

const toView = (message: MentorMessage): MessageView => ({
  id: message.id,
  role: message.role === 'user' ? 'user' : 'mentor',
  text: message.content,
  quick: message.role === 'user' ? [] : quickReplies(message.provider, readState(message.lesson)),
  stored: true,
});

export async function readHistory(userId: string): Promise<MessageView[]> {
  const messages = await db.mentorMessage.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: KEPT_MESSAGES });
  return messages.reverse().map(toView);
}

export async function clearHistory(userId: string): Promise<void> {
  await db.mentorMessage.deleteMany({ where: { userId } });
}

// ---------- Questions per day ----------

export async function questionsLeft(userId: string): Promise<{ left: number; max: number }> {
  const [max, usage] = await Promise.all([
    getLimit('mentorQuestionsPerDay'),
    db.mentorUsage.findUnique({ where: { userId_day: { userId, day: localDay() } }, select: { count: true } }),
  ]);
  return { left: Math.max(0, max - (usage?.count ?? 0)), max };
}

/** Counts a question before it is answered, in one statement, so two open tabs cannot pass the limit. */
async function takeQuestion(userId: string): Promise<string> {
  const max = await getLimit('mentorQuestionsPerDay');
  const day = localDay();
  await db.mentorUsage.upsert({ where: { userId_day: { userId, day } }, create: { userId, day, count: 0 }, update: {} });
  const { count } = await db.mentorUsage.updateMany({ where: { userId, day, count: { lt: max } }, data: { count: { increment: 1 } } });
  if (!count) throw new AppError('MENTOR_LIMIT', { values: { limit: max } });
  await db.mentorUsage.deleteMany({ where: { userId, day: { lt: day } } });
  return day;
}

async function returnQuestion(userId: string, day: string): Promise<void> {
  await db.mentorUsage.updateMany({ where: { userId, day, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}

// ---------- Money per month, one purse for everybody ----------

async function purse(): Promise<{ cap: number; spent: number }> {
  const [cap, spend] = await Promise.all([getLimit('mentorUsdPerMonth'), db.mentorSpend.findUnique({ where: { month: localMonth() } })]);
  return { cap: cap * MICRO, spent: spend?.microUsd ?? 0 };
}

/** Sets the highest possible cost aside. Returns the month, or null when the rest of the money is not enough. */
async function reserve(highest: number): Promise<string | null> {
  const { cap } = await purse();
  if (highest > cap) return null;
  const month = localMonth();
  await db.mentorSpend.upsert({ where: { month }, create: { month, microUsd: 0 }, update: {} });
  const { count } = await db.mentorSpend.updateMany({ where: { month, microUsd: { lte: cap - highest } }, data: { microUsd: { increment: highest } } });
  return count ? month : null;
}

async function settle(month: string, reserved: number, real: number): Promise<void> {
  await db.mentorSpend.update({ where: { month }, data: { microUsd: { increment: real - reserved } } });
}

// ---------- Who answers ----------

const EMPTY: MentorRequest = { question: '', history: [], notes: '', log: null, logChosen: false, state: null };

export type MentorMode = 'off' | 'demo' | 'consent' | 'budget' | 'full';

/** What the page says about the mentor right now. */
export async function mentorMode(user: SessionUser): Promise<{ mode: MentorMode; percent: number }> {
  const [max, { cap, spent }] = await Promise.all([getLimit('mentorQuestionsPerDay'), purse()]);
  const percent = cap ? Math.max(0, Math.floor(((cap - spent) / cap) * 100)) : 0;
  if (max === 0) return { mode: 'off', percent };
  if (!env().ANTHROPIC_API_KEY) return { mode: 'demo', percent };
  if (!(await mayUsePublicFeatures(user))) return { mode: 'consent', percent };
  return { mode: cap - spent < anthropicMentor.worstCase(EMPTY) ? 'budget' : 'full', percent };
}

type Answered = MentorAnswer & { provider: string; failed?: boolean };

/** The outside provider when it is allowed, paid for and working. The sample mentor in every other case. */
async function answer(user: SessionUser, request: MentorRequest): Promise<Answered> {
  const demo = async (failed?: boolean): Promise<Answered> => ({ ...(await demoMentor.answer(request)), provider: demoMentor.name, failed });
  if (!env().ANTHROPIC_API_KEY || !(await mayUsePublicFeatures(user))) return demo();
  const highest = anthropicMentor.worstCase(request);
  const month = await reserve(highest);
  if (!month) return demo();
  let result: MentorAnswer;
  try {
    result = await anthropicMentor.answer(request);
  } catch (error) {
    console.error(`[mentor] The provider failed: ${describeFailure(error)}`);
    // After a timeout nobody knows what will be charged, so the money stays set aside.
    if (wasFree(error)) await settle(month, highest, 0);
    return demo(true);
  }
  await settle(month, highest, result.microUsd);
  return result.text ? { ...result, provider: anthropicMentor.name } : demo(true);
}

// ---------- A question ----------

/** Keys of the person's own projects. They must not end up in a chat, however they got into the text. */
async function ownKeys(userId: string): Promise<string[]> {
  const accounts = await db.labAccount.findMany({ where: { project: { userId } }, select: { paymeKey: true, clickSecret: true } });
  return accounts.flatMap(({ paymeKey, clickSecret }) => [paymeKey, clickSecret, Buffer.from(`Paycom:${paymeKey}`).toString('base64')]);
}

async function store(userId: string, projectId: string | null, question: string, reply: { text: string; provider: string; state: LessonState | null }): Promise<MessageView[]> {
  const now = Date.now();
  const common = { userId, projectId, provider: reply.provider };
  const rows = await db.$transaction([
    db.mentorMessage.create({ data: { ...common, role: 'user', content: question, createdAt: new Date(now) } }),
    db.mentorMessage.create({ data: { ...common, role: 'mentor', content: reply.text, lesson: reply.state ? JSON.stringify(reply.state) : '', createdAt: new Date(now + 1) } }),
  ]);
  const tooOld = await db.mentorMessage.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' }, skip: KEPT_MESSAGES, select: { createdAt: true } });
  if (tooOld) await db.mentorMessage.deleteMany({ where: { userId, createdAt: { lte: tooOld.createdAt } } });
  return rows.map(toView);
}

export async function askMentor(user: SessionUser, { message, projectId, logId }: MentorInput): Promise<{ messages: MessageView[]; left: number }> {
  await limit('mentor', user.id, 10, MINUTE);
  const t = getMessages().mentor;
  const project = projectId ? await ownedProject(user.id, projectId) : null;
  const chosenLog = project && logId ? await readLog(project.id, logId) : null;
  if (logId && !chosenLog) throw new AppError('NOT_FOUND');

  const danger = checkSafety(message);
  if (danger === 'serious') {
    // Neither stored nor counted, and nobody outside sees it: the child is told exactly that.
    const texts = [message, format(t.safety.serious, HELP_LINES)];
    return {
      messages: texts.map((text, index) => ({ id: `now-${Date.now()}-${index}`, role: index ? 'mentor' : 'user', text, quick: [], stored: false })),
      left: (await questionsLeft(user.id)).left,
    };
  }

  const keys = await ownKeys(user.id);
  const clean = (text: string) => {
    const hidden = hideValues(text, keys, mask('secret'));
    const result = hidePersonal(hidden, mask);
    return hidden === text || result.kinds.includes('secret') ? result : { ...result, kinds: ['secret' as const, ...result.kinds] };
  };
  const question = clean(message);
  // The child learns what was hidden and why, before anything else.
  const withNote = (text: string) => (question.kinds.length ? `${format(t.hidden.note, { list: question.kinds.map((kind) => t.hidden.kinds[kind]).join(', ') })}\n\n${text}` : text);

  if (danger) {
    const messages = await store(user.id, project?.id ?? null, question.text, { text: withNote(t.safety[danger]), provider: 'safety', state: null });
    return { messages, left: (await questionsLeft(user.id)).left };
  }

  const day = await takeQuestion(user.id);
  let messages: MessageView[];
  let isCounted = false;
  try {
    const last = await db.mentorMessage.findMany({ where: { userId: user.id, provider: { not: 'safety' } }, orderBy: { createdAt: 'desc' }, take: SENT_MESSAGES });
    const state = readState(last[0]?.lesson ?? '');
    const log = chosenLog ?? (project ? await openLog(project.id, state) : null);
    const reply = await answer(user, {
      question: question.text,
      history: last.reverse().map(({ role, content }) => ({ role: role === 'user' ? 'user' : 'mentor', text: content })),
      notes: project ? clean(project.notes).text.slice(0, SENT_NOTES) : '',
      log: log && { ...log, request: clean(log.request).text, response: clean(log.response).text },
      logChosen: chosenLog !== null,
      state,
    });
    const text = withNote(reply.failed ? `${t.demo.failed}\n\n${reply.text}` : reply.text);
    messages = await store(user.id, project?.id ?? null, question.text, { ...reply, text });
    isCounted = !reply.failed;
  } finally {
    // A question that got no real answer is not lost.
    if (!isCounted) await returnQuestion(user.id, day);
  }
  return { messages, left: (await questionsLeft(user.id)).left };
}

/** The entry the lesson is about, otherwise the newest failed one. */
const openLog = async (projectId: string, state: LessonState | null) => (state?.log ? await readLog(projectId, state.log) : null) ?? (await readLog(projectId));
