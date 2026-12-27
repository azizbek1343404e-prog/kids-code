import 'server-only';
import { getMessages, type Messages } from '@/lib/i18n';
import { plain } from './safety';

type Lessons = Messages['mentor']['lessons'];
export type TopicId = keyof Lessons['topics'];
export type Lesson = { explain: string; question: string; hint: string; lang: string; code: string };

/** Small letters without apostrophes and signs, with a space at both ends. */
export const bare = (text: string): string => plain(text).replaceAll("'", '');

const CODE_LINE = /[;{}<>]|=\s*\S|\)\s*:?\s*$|^\s+(?:return|break|continue|pass)\b|^\s*(?:def|import|from|const|let|var|class|function|return|print)\b.*[('"]/;

/** Only what the reader says: no code, no links. Otherwise every pasted "for" would be a question about loops. */
export const prose = (text: string): string =>
  text
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .split('\n')
    .filter((line, _, lines) => lines.length === 1 || !CODE_LINE.test(line))
    .join('\n');

/**
 * Which subject wins when a question names several. "Telegram botga to'lov qo'shish" is about payment,
 * "Python'da sikl" is about loops.
 */
const RANK: Partial<Record<TopicId, number>> = {
  debug: 0, start: 1, html: 2, js: 2, python: 2, css: 3, server: 3, http: 3,
  idea: 5, responsive: 5, webhook: 5, database: 5, git: 5, hosting: 5, payment: 5,
  repeat: 6, tiyin: 6, paymeKey: 6, clickSign: 6,
};
const USUAL_RANK = 4;
const WEAK_RANK = 1;

/** Uzbek adds endings to a word: bot, botlar, botimga, botingdagi. */
const ENDINGS = '(?:cha)?(?:lar)?(?:im|ing|i|si|m|ng|imiz|ingiz)?(?:ni|ga|da|dan|ning|ka|qa|dagi)?(?:mi)?';

type Key = { topic: TopicId; sign: RegExp; rank: number; length: number };
let keys: Key[] | undefined;

function readKeys(): Key[] {
  const topics = Object.entries(getMessages().mentor.lessons.topics) as [TopicId, { words: string }][];
  return topics.flatMap(([topic, { words }]) =>
    words.split(',').map((entry) => {
      const weak = entry.endsWith('?');
      const parts = entry.replace('?', '').trim().split(' ');
      const signs = parts.map((part) => (part.endsWith('*') ? `${part.slice(0, -1)}\\S*` : part + ENDINGS));
      return {
        topic,
        // One or two other words may stand in between: "telefonda saytim buziladi".
        sign: new RegExp(` ${signs.join(' (?:\\S+ ){0,2}')} `),
        rank: weak ? WEAK_RANK : (RANK[topic] ?? USUAL_RANK),
        length: parts.join('').length,
      };
    }),
  );
}

/** Subjects named in a text, the most likely first. */
export function findTopics(text: string): TopicId[] {
  keys ??= readKeys();
  const words = bare(prose(text));
  const scores = new Map<TopicId, number>();
  for (const rank of [6, 5, 4, 3, 2, 1, 0]) {
    const found = new Map<TopicId, number>();
    for (const key of keys) if (key.rank === rank && !scores.has(key.topic) && key.sign.test(words)) found.set(key.topic, (found.get(key.topic) ?? 0) + key.length);
    for (const [topic, length] of [...found].sort((a, b) => b[1] - a[1])) scores.set(topic, length);
  }
  return [...scores.keys()];
}

/** A lesson by its key: "topics.bot", "errors.name" or "http.404". */
export function lessonOf(key: string): Lesson | null {
  const { topics, errors, http, httpQuestions } = getMessages().mentor.lessons;
  const [group, id = ''] = key.split('.');
  const pick = <T>(from: Record<string, T>): T | null => (Object.hasOwn(from, id) ? (from[id] ?? null) : null);
  if (group === 'topics') return pick<Lesson>(topics);
  if (group === 'errors') return pick<Lesson>(errors);
  const about = group === 'http' ? pick<{ explain: string; hint: string }>(http) : null;
  return about && { ...about, question: Number(id) < 500 ? httpQuestions.client : httpQuestions.server, lang: topics.http.lang, code: topics.http.code };
}

/** The first choices for somebody who does not know what to ask. */
export const FIRST_TOPICS: TopicId[] = ['start', 'idea', 'html', 'python', 'bot', 'api', 'payment', 'debug'];

export const topicTitle = (id: TopicId): string => getMessages().mentor.lessons.topics[id].title;
