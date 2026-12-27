import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { demoMentor, quickReplies } from '@/features/mentor/demo';
import { findError, findLine, findPaymentCode } from '@/features/mentor/errors';
import { FIRST_TOPICS, findTopics, lessonOf, topicTitle, type TopicId } from '@/features/mentor/knowledge';
import type { LessonState, LogFacts, MentorRequest } from '@/features/mentor/provider';
import { getMessages } from '@/lib/i18n';

const { lessons, demo, lab, quick } = getMessages().mentor;
const topics = Object.keys(lessons.topics) as TopicId[];
const all = [...Object.entries(lessons.topics).map(([id, lesson]) => [`topics.${id}`, lesson] as const), ...Object.entries(lessons.errors).map(([id, lesson]) => [`errors.${id}`, lesson] as const)];

const ask = (question: string, rest: Partial<MentorRequest> = {}) => demoMentor.answer({ question, history: [], notes: '', log: null, logChosen: false, state: null, ...rest });

describe('lessons', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'lessons-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('teach in small portions', () => {
    for (const [id, { explain, question, hint, code }] of all) {
      expect(explain.length, id).toBeLessThan(330);
      expect(question.replace(/`[^`]*`/g, '').match(/\?/g), id).toHaveLength(1);
      expect(hint.length, id).toBeLessThan(330);
      expect(code.split('\n').length, id).toBeLessThanOrEqual(24);
      // Code must fit a phone without much scrolling.
      expect(Math.max(...code.split('\n').map((line) => line.length)), id).toBeLessThanOrEqual(140);
    }
  });

  it('show Python that compiles', () => {
    const codes = all.filter(([, { lang }]) => lang === 'python').map(([id, { code }]) => [id, code]);
    expect(codes.length).toBeGreaterThan(20);
    const check = 'import json, sys\nfor name, code in json.load(sys.stdin):\n    compile(code, name, "exec")';
    const result = spawnSync('python3', ['-c', check], { input: JSON.stringify(codes), encoding: 'utf8' });
    expect(result.stderr).toBe('');
  });

  it('show JavaScript that parses', () => {
    const scripts = all.flatMap(([id, { lang, code }]) => (lang === 'js' ? [[id, code]] : lang === 'html' ? [...code.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => [id, match[1]]) : []));
    expect(scripts.length).toBeGreaterThan(12);
    for (const [id, code] of scripts) {
      const file = path.join(folder, `${id}.mjs`);
      writeFileSync(file, code as string);
      expect(() => execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }), id).not.toThrow();
    }
  });

  it('are found by their own title', () => {
    for (const id of topics) expect(findTopics(topicTitle(id))[0], topicTitle(id)).toBe(id);
    expect(new Set(FIRST_TOPICS).size).toBe(8);
  });

  it('exist for every key and for nothing else', () => {
    expect(lessonOf('topics.bot')?.lang).toBe('python');
    expect(lessonOf('http.404')?.question).toBe(lessons.httpQuestions.client);
    expect(lessonOf('http.502')?.question).toBe(lessons.httpQuestions.server);
    for (const key of ['topics.nothing', 'topics.constructor', 'errors.', 'http.200', 'lab', '']) expect(lessonOf(key), key).toBeNull();
  });
});

describe('finding the subject', () => {
  it.each<[string, TopicId]>([
    ['Dasturlashni nimadan boshlasam bo’ladi?', 'start'],
    ['men dasturchi bo‘lmoqchiman', 'start'],
    ['Python o‘rganmoqchiman', 'python'],
    ['Nima yasasam ekan, g‘oya kerak', 'idea'],
    ['Saytga rasm qo‘yish qanday?', 'html'],
    ['sayt rangini qanday o‘zgartiraman', 'css'],
    ['matnni o’rtaga qo’yish', 'css'],
    ['Tugma bosilganda matn chiqsin', 'js'],
    ['saytim telefonda buzilib ketyapti', 'responsive'],
    ['Telefonda sayt xunuk ko‘rinadi', 'responsive'],
    ['Kompyuterim yo‘q, telefonda kod yozsa bo‘ladimi?', 'phone'],
    ['android ilova qilmoqchiman', 'app'],
    ['if else qanday ishlaydi', 'condition'],
    ['python’da sikl nima', 'loop'],
    ['Funksiya nima uchun kerak?', 'function'],
    ['ro‘yxatga element qo‘shish python', 'list'],
    ['ro‘yxatdan o‘tish sahifasini qanday qilaman', 'form'],
    ['API nima?', 'api'],
    ['ob-havo chiqaradigan narsa', 'api'],
    ['Json faylni o‘qish', 'json'],
    ['await nima qiladi', 'async'],
    ['Telegram bot yasamoqchiman', 'bot'],
    ['botimga tugma qo‘shmoqchiman', 'bot'],
    ['bot tokenini qayerdan olaman', 'bot'],
    ['tokenni qanday yashiraman', 'token'],
    ['webhook va polling farqi', 'webhook'],
    ['localhost degani nima', 'server'],
    ['ma’lumotlar bazasi kerak', 'database'],
    ['foydalanuvchi ma’lumotini saqlash', 'database'],
    ['git push qilolmayapman', 'git'],
    ['saytni internetga chiqarmoqchiman', 'hosting'],
    ['saytga to‘lov qo‘shish', 'payment'],
    ['telegram botga to‘lov ulash', 'payment'],
    ['payme integratsiya', 'payment'],
    ['click', 'payment'],
    ['to‘lov summasi noto‘g‘ri deyapti', 'tiyin'],
    ['Authorization sarlavhasini qanday tekshiraman', 'paymeKey'],
    ['sign_string nima', 'clickSign'],
    ['takroriy so‘rov kelsa nima qilay', 'repeat'],
    ['o‘yin yasash', 'game'],
    ['sun’iy intellekt ulamoqchiman botga', 'ai'],
    ['kodim ishlamayapti', 'debug'],
    ['Как сделать телеграм бот', 'bot'],
    ['ботимга тўлов қўшиш', 'payment'],
  ])('%s', (question, topic) => {
    expect(findTopics(question)[0]).toBe(topic);
  });

  it.each(['bugun havo issiq', 'gitara chalaman', 'pulli kurs kerakmi', 'formatlash qiyin', '', '👍'])('finds nothing in "%s"', (question) => {
    expect(findTopics(question)).toEqual([]);
  });

  it('does not take pasted code for a question', () => {
    expect(findTopics('Nega ishlamayapti?\nfor i in range(3):\n    print(i)\nif x == 1:\n    return x')).toEqual(['debug']);
    expect(findTopics('```js\nfetch("/api")\n```\nTugma nega bosilmayapti')).toEqual(['js']);
    expect(findTopics('https://saytim.uz/api/bot')).toEqual([]);
  });
});

describe('finding an error', () => {
  it.each<[string, string, string | undefined]>([
    [`Traceback (most recent call last):\n  File "main.py", line 3, in <module>\n    print(ism)\nNameError: name 'ism' is not defined`, 'name', 'ism'],
    ['IndentationError: expected an indented block after \'if\' statement on line 2', 'indent', undefined],
    ["SyntaxError: '(' was never closed", 'pySyntax', undefined],
    ["SyntaxError: invalid syntax. Perhaps you forgot a comma?", 'pySyntax', undefined],
    ['TypeError: can only concatenate str (not "int") to str', 'mixed', undefined],
    ["ValueError: invalid literal for int() with base 10: 'abc'", 'number', undefined],
    ['IndexError: list index out of range', 'index', undefined],
    ["KeyError: 'narx'", 'key', 'narx'],
    ["TypeError: 'NoneType' object is not subscriptable", 'none', undefined],
    ["AttributeError: 'str' object has no attribute 'append'", 'attribute', 'append'],
    ["AttributeError: 'NoneType' object has no attribute 'upper'", 'none', undefined],
    ["ModuleNotFoundError: No module named 'telebot'", 'module', 'telebot'],
    ["FileNotFoundError: [Errno 2] No such file or directory: 'data.txt'", 'file', 'data.txt'],
    ["Error: ENOENT: no such file or directory, open 'data.json'", 'file', 'data.json'],
    ['ZeroDivisionError: division by zero', 'zero', undefined],
    ['OSError: [Errno 98] Address already in use', 'portBusy', undefined],
    ['Error: listen EADDRINUSE: address already in use :::3000', 'portBusy', undefined],
    ['Uncaught ReferenceError: jami is not defined\n    at app.js:14', 'notDefined', 'jami'],
    ["Uncaught TypeError: Cannot read properties of undefined (reading 'narx')", 'undefinedRead', 'narx'],
    ["Cannot read property 'length' of null", 'undefinedRead', 'length'],
    ['TypeError: mevalar.map is not a function', 'notFunction', 'mevalar.map'],
    ['TypeError: Assignment to constant variable.', 'constant', undefined],
    ['SyntaxError: Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON', 'badJson', undefined],
    ['json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)', 'badJson', undefined],
    ['Uncaught SyntaxError: Unexpected token }', 'jsSyntax', undefined],
    ['SyntaxError: missing ) after argument list', 'jsSyntax', undefined],
    ['ReferenceError: require is not defined in ES module scope', 'modules', undefined],
    ["Error: Cannot find module 'express'", 'nodeModule', 'express'],
    ['Error: connect ECONNREFUSED 127.0.0.1:8000', 'refused', undefined],
    ["Access to fetch at 'https://x.uz' has been blocked by CORS policy", 'cors', undefined],
    ['TypeError: Failed to fetch', 'network', undefined],
    ['Conflict: terminated by other getUpdates request; make sure that only one bot instance is running', 'botTwice', undefined],
    ['telegram {"ok":false,"error_code":401,"description":"Unauthorized"}', 'botToken', undefined],
    ['fatal: not a git repository (or any of the parent directories): .git', 'gitRepo', undefined],
    ['CONFLICT (content): Merge conflict in index.html', 'gitConflict', undefined],
    ["error: failed to push some refs to 'github.com:men/loyiha.git'", 'gitRejected', undefined],
    ['sqlite3.OperationalError: no such table: kitob', 'noTable', 'kitob'],
    ['sqlite3.OperationalError: near "FORM": syntax error', 'sqlSyntax', undefined],
  ])('%s', (text, id, name) => {
    expect(findError(text)).toEqual({ id, name });
  });

  it('reads curly quotes of phone keyboards', () => {
    expect(findError('NameError: name ‘ism’ is not defined')).toEqual({ id: 'name', name: 'ism' });
  });

  it.each([
    ['404 xatosi chiqdi', 404],
    ['500', 500],
    ['HTTP 429 Too Many Requests', 429],
    ['502 Bad Gateway', 502],
    ['sayt 403 deyapti, nima qilay, ochilmayapti, error', 403],
  ])('%s', (text, status) => {
    expect(findError(text)).toEqual({ status });
  });

  it.each(['narxi 500 so‘m bo‘lsa server nima qiladi', '404 ta kitob bor, xato emas', 'Eni 500px bo‘lsin, sahifa kichik', '2500 xato', 'salom'])('no error in "%s"', (text) => {
    expect(findError(text)).toBeNull();
  });

  it('finds the line', () => {
    expect(findLine('File "a.py", line 3, in <module>\n  File "b.py", line 12, in f')).toBe(12);
    expect(findLine('at app.js:14:9')).toBe(14);
    expect(findLine('hech narsa')).toBeNull();
  });

  it('finds the error codes of the two payment styles', () => {
    expect(findPaymentCode('-31001 qaytdi')).toEqual({ provider: 'payme', code: -31001 });
    expect(findPaymentCode('32504 xatosi')).toEqual({ provider: 'payme', code: -32504 });
    expect(findPaymentCode('−31050')).toEqual({ provider: 'payme', code: -31050 });
    expect(findPaymentCode('Click -1 qaytaryapti')).toEqual({ provider: 'click', code: -1 });
    for (const text of ['31003 so‘m turadi', '-1 chiqdi', '-31999', '131001']) expect(findPaymentCode(text), text).toBeNull();
  });
});

describe('the sample mentor', () => {
  it('explains and asks, then hints, then shows the code', async () => {
    const lesson = lessons.topics.bot;
    const first = await ask('Telegram bot yasamoqchiman');
    expect(first).toEqual({ text: `${lesson.explain}\n\n${demo.ask.replace('{question}', lesson.question)}`, state: { id: 'topics.bot', step: 1 }, microUsd: 0 });
    expect(first.text).not.toContain('```');
    const second = await ask('Salom desin', { state: first.state });
    expect(second.text).toContain(lesson.hint);
    expect(second.text).not.toContain('```');
    const third = await ask(quick.show, { state: second.state });
    expect(third.text).toContain(`\`\`\`python\n${lesson.code}\n\`\`\``);
    const last = await ask('davom et', { state: third.state });
    expect(last).toMatchObject({ text: demo.done, state: { id: 'list' } });
  });

  it('gives a hint before the code, even when the code is asked for at once', async () => {
    const first = await ask('menga bot kodini yozib ber');
    expect(first.state).toEqual({ id: 'topics.bot', step: 1 });
    const second = await ask('kodni ber', { state: first.state });
    expect(second.text).toContain(demo.hintFirst);
    expect(second.text).not.toContain('```');
    expect((await ask('kodni ber', { state: second.state })).text).toContain('```python');
  });

  it('tells an answer from a new question', async () => {
    const hosting: LessonState = { id: 'topics.hosting', step: 1 };
    expect((await ask('serverda ishlaydigan kodi bor', { state: hosting })).state).toEqual({ id: 'topics.hosting', step: 2 });
    expect((await ask('server nima?', { state: hosting })).state).toEqual({ id: 'topics.server', step: 1 });
    expect((await ask('css', { state: hosting })).state).toEqual({ id: 'topics.css', step: 1 });
    expect((await ask('bot', { state: { id: 'topics.start', step: 1 } })).state).toEqual({ id: 'topics.bot', step: 1 });
    expect((await ask(topicTitle('hosting'), { state: { id: 'topics.hosting', step: 2 } })).state).toEqual({ id: 'topics.hosting', step: 1 });
  });

  it('explains a pasted error with its name and line', async () => {
    const { text, state } = await ask(`File "main.py", line 7\nNameError: name 'ism' is not defined`);
    expect(text).toContain('`ism`');
    expect(text).toContain('7-qatorda');
    expect(state).toEqual({ id: 'errors.name', step: 1, name: 'ism', line: 7 });
    expect(text).not.toMatch(/\{\w+\}/);
    expect((await ask('FileNotFoundError')).text).toContain(lessons.noName);
  });

  it('explains a payment code', async () => {
    const { text, state } = await ask('-31001 nima degani?');
    expect(text).toContain('`-31001`');
    expect(text).toContain(getMessages().lab.meanings.payme['-31001']);
    expect(state?.id).toBe('topics.tiyin');
  });

  const log: LogFacts = {
    id: 'log1', provider: 'payme', operation: 'CreateTransaction', time: '14:05:09', kind: 'body',
    finding: 'Xato kutilgandi', expect: '-31001 xatosi', why: 'Pul yo‘qoladi.', fix: 'Summani tekshir.', lesson: 'topics.tiyin', request: '{}', response: 'HTTP 200\n{}',
  };

  it('explains a chosen entry of the log', async () => {
    const first = await ask('Bu nima?', { log, logChosen: true });
    for (const part of ['CreateTransaction', '14:05:09', log.finding, log.expect, log.why, lab.questions.body]) expect(first.text).toContain(part);
    expect(first.state).toEqual({ id: 'lab', step: 1, log: 'log1' });
    const second = await ask('bilmayman', { log, state: first.state });
    expect(second.text).toContain(log.fix);
    expect((await ask('kodni ko‘rsat', { log, state: second.state })).text).toContain(lessons.topics.tiyin.code);
    // The entry was deleted in the meantime.
    expect((await ask('bilmayman', { state: first.state })).text).toContain(lessons.topics.payment.hint);
    expect((await ask('?', { log: { ...log, kind: 'fine', finding: '' }, logChosen: true })).text).toContain(lab.fine);
  });

  it('looks into the newest failed request and the notes of the project by itself', async () => {
    expect((await ask('to‘lov nega ishlamayapti?', { log })).state).toEqual({ id: 'lab', step: 1, log: 'log1' });
    expect((await ask('payme nima?', { log })).state?.id).toBe('topics.payment');
    const { text, state } = await ask('endi nima qilaman?', { notes: 'Kitob do‘koni. Savat ishlayapti.' });
    expect(text).toContain(topicTitle('payment'));
    expect(state?.id).toBe('topics.payment');
  });

  it('answers small talk without losing the lesson', async () => {
    const state: LessonState = { id: 'topics.bot', step: 1 };
    expect(await ask('sen robotmisan?', { state })).toMatchObject({ text: demo.who, state });
    expect(await ask('rahmat', { state })).toMatchObject({ text: demo.thanks, state });
    expect(await ask('Salom!')).toMatchObject({ text: demo.hello, state: { id: 'list' } });
    expect(await ask('asdf qwer')).toMatchObject({ text: demo.unknown, state: { id: 'list' } });
  });

  it('offers the next step as buttons', () => {
    expect(quickReplies('demo', { id: 'topics.bot', step: 1 })).toEqual([quick.hint, quick.show]);
    expect(quickReplies('demo', { id: 'topics.bot', step: 2 })).toEqual([quick.show]);
    expect(quickReplies('demo', { id: 'topics.bot', step: 3 })).toEqual([]);
    expect(quickReplies('demo', { id: 'list', step: 3 })).toHaveLength(FIRST_TOPICS.length);
    expect(quickReplies('safety', null)).toEqual([]);
    expect(quickReplies('anthropic', null)).toEqual([quick.hint, quick.show]);
  });

  it('understands its own buttons', async () => {
    for (const id of FIRST_TOPICS) expect((await ask(topicTitle(id), { state: { id: 'topics.css', step: 1 } })).state, id).toEqual({ id: `topics.${id}`, step: 1 });
  });
});
