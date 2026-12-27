import 'server-only';
import { meaningOf } from '@/features/lab/describe';
import { format, getMessages } from '@/lib/i18n';
import { findError, findLine, findPaymentCode } from './errors';
import { bare, findTopics, FIRST_TOPICS, lessonOf, prose, topicTitle, type Lesson, type TopicId } from './knowledge';
import type { LessonState, LogFacts, MentorAnswer, MentorProvider, MentorRequest } from './provider';

/**
 * The mentor that works without any key. It does not think: it recognises an error text, an entry of the
 * lab or a subject and tells a ready lesson in three steps (explain and ask, hint, code).
 */

const CODE = / (?:kod|kodni|kodini|namuna|namunani|javobni|javobini|yechim|yechimni|yechimini) (?:\S+ )?(?:korsat|ber|yoz|ayt|tashla|kerak)| show (?:me )?(?:the )?code|^ (?:toliq )?(?:kod|kodi|kodni) $/;
const HINT = / maslahat| bilma[sy]| bilmad| tushunm| tushunarsiz| davom | yana | keyin|^ (?:ha|yoq|ok|xop|mayli) $/;
const THANKS = / ra[hx]mat| tashakkur| spasibo| thank| tushundim| ishladi | ishlayapti | boldi | zor /;
const HELLO = /^ (?:salom|assalom|hello|hi|privet|zdravstvuy|qalay|qales|hayrli)/;
const WHO = / (?:sen|siz) (?:ozi )?(?:kim|nima[ms]|odam|robot|haqiqiy|chatgpt|claude|dastur|bot)[sm]?\S* | robotmi| odammi| isming nima| kimsan| who are you/;
/** The reader asks, and does not answer the mentor's question. */
const ASKS = / (?:nima|qanday|qanaqa|nega|nimaga|qayer\S*|qaysi|qachon|kim|qilib|orgat\S*|tushuntir\S*|how|what|why) /;

/** Their question offers other subjects, so a subject in the reply is a choice. */
const DOORS = ['topics.start', 'topics.phone', 'topics.idea'];

const LIST: LessonState = { id: 'list', step: 3 };

type Reply = Omit<MentorAnswer, 'microUsd'>;

const fill = (text: string, state: LessonState): string => format(text, { name: state.name ?? getMessages().mentor.lessons.noName });

/** Step 1: explain and ask one question. */
function begin(state: Omit<LessonState, 'step'>, before: string[] = [], question?: string): Reply {
  const { demo: t } = getMessages().mentor;
  const opened: LessonState = { ...state, step: 1 };
  const lesson = lessonOf(state.id) as Lesson;
  const parts = [...before, fill(lesson.explain, opened), ...(state.line ? [format(t.line, { line: state.line })] : []), format(t.ask, { question: fill(question ?? lesson.question, opened) })];
  return { text: parts.join('\n\n'), state: opened };
}

function explainLog(log: LogFacts): Reply {
  const { lab: t, demo } = getMessages().mentor;
  const { providers } = getMessages().lab;
  const seen = format(t.seen, { operation: log.operation, time: log.time, provider: providers[log.provider] });
  const parts =
    log.kind === 'fine'
      ? [seen, t.fine, format(demo.ask, { question: t.fineQuestion })]
      : [
          seen,
          [log.finding || t.other, log.expect && format(t.expected, { expect: log.expect })].filter(Boolean).join('\n'),
          log.why && format(t.why, { why: log.why }),
          format(demo.ask, { question: t.questions[log.kind] }),
        ];
  return { text: parts.filter(Boolean).join('\n\n'), state: { id: 'lab', step: 1, log: log.id } };
}

/** What is told in the second and third step. */
function rest(state: LessonState, log: LogFacts | null): Pick<Lesson, 'hint' | 'lang' | 'code'> | null {
  if (state.id !== 'lab') return lessonOf(state.id);
  // The entry can be gone by now: logs are cleared and only the newest ones are kept.
  const lesson = lessonOf(log?.lesson ?? 'topics.payment') as Lesson;
  const { lab: t } = getMessages().mentor;
  const hint = !log ? lesson.hint : log.kind === 'fine' ? t.fineHint : log.fix || t.hints[log.kind];
  return { ...lesson, hint };
}

/** Step 2: a hint. Step 3: the code. After that the lesson is over. */
function goOn(state: LessonState, log: LogFacts | null, wantsCode: boolean): Reply {
  const { demo: t } = getMessages().mentor;
  const lesson = rest(state, log);
  if (!lesson || state.step === 3) return { text: t.done, state: LIST };
  if (state.step === 1) {
    const hint = format(t.hint, { hint: fill(lesson.hint, state) });
    return { text: wantsCode ? `${t.hintFirst}\n\n${hint}` : hint, state: { ...state, step: 2 } };
  }
  return { text: `${t.sample}\n\n\`\`\`${lesson.lang}\n${lesson.code}\n\`\`\`\n\n${t.sampleAfter}`, state: { ...state, step: 3 } };
}

function reply({ question, state, notes, log, logChosen }: MentorRequest): Reply {
  const { demo: t, lessons } = getMessages().mentor;
  if (log && logChosen) return explainLog(log);

  const error = findError(question);
  if (error) return begin('status' in error ? { id: `http.${error.status}` } : { id: `errors.${error.id}`, name: error.name, line: findLine(question) ?? undefined });

  const failed = findPaymentCode(question);
  if (failed) {
    const { provider, code } = failed;
    const id = code === -32504 ? 'paymeKey' : code === -31001 || (provider === 'click' && code === -2) ? 'tiyin' : provider === 'click' && code === -1 ? 'clickSign' : 'payment';
    return begin({ id: `topics.${id}` }, [format(t.paymentCode, { code, meaning: meaningOf(provider, code) })]);
  }

  const words = bare(prose(question));
  const isShort = words.trim().split(' ').length <= 6;
  const open = state && state.id !== 'list' ? state : null;
  if (isShort && WHO.test(words)) return { text: t.who, state };
  if (isShort && open && CODE.test(words)) return goOn(open, log, true);

  const found = findTopics(question);
  const topic = found[0];
  const chosen = topic && bare(topicTitle(topic)) === words;
  const asks = question.includes('?') || ASKS.test(words);
  // The reader answers the open question, unless they clearly move to something else.
  const asked = open ? lessonOf(open.id)?.question : undefined;
  const mentioned = topic && asked && !DOORS.includes(open?.id ?? '') && findTopics(asked).includes(topic);
  const isAnswer = open && open.step < 3 && !chosen && (!topic || topic === 'debug' || `topics.${topic}` === open.id || (mentioned && !asks));

  if (topic && !isAnswer) {
    const isBroken = found.includes('debug');
    // "Why does the payment fail?" with a project chosen: its newest failed request knows more than a lesson.
    if (isBroken && log && (topic === 'debug' || ['payment', 'tiyin', 'paymeKey', 'clickSign', 'repeat', 'server'].includes(topic))) return explainLog(log);
    return begin({ id: `topics.${topic}` }, [], isBroken ? lessons.topics.debug.question : undefined);
  }
  if (isShort && THANKS.test(words)) return { text: t.thanks, state };
  if (open && (open.step < 3 || (isShort && (HINT.test(words) || CODE.test(words))))) return goOn(open, log, CODE.test(words));
  if (HELLO.test(words)) return { text: t.hello, state: LIST };

  const fromNotes = findTopics(notes).find((id) => id !== 'debug') as TopicId | undefined;
  if (fromNotes) return begin({ id: `topics.${fromNotes}` }, [format(t.notes, { title: topicTitle(fromNotes) })]);
  return { text: t.unknown, state: LIST };
}

export const demoMentor: MentorProvider = {
  name: 'demo',
  worstCase: () => 0,
  answer: async (request) => ({ ...reply(request), microUsd: 0 }),
};

/** Buttons under the last answer. */
export function quickReplies(provider: string, state: LessonState | null): string[] {
  const { quick } = getMessages().mentor;
  if (provider === 'safety') return [];
  if (provider !== 'demo') return [quick.hint, quick.show];
  if (state?.id === 'list') return FIRST_TOPICS.map(topicTitle);
  return state?.step === 1 ? [quick.hint, quick.show] : state?.step === 2 ? [quick.show] : [];
}
