import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { createSession, sessionCookieName } from '@/lib/session';
import { localYear } from '@/lib/time';

const ORIGIN = 'http://localhost:3000';

type CallOptions = {
  method?: string;
  body?: unknown;
  rawBody?: BodyInit;
  cookie?: string;
  params?: Record<string, string>;
  headers?: Record<string, string | undefined>;
  path?: string;
};

// Each handler has its own parameter type; tests only care about the answer.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (req: NextRequest, route: any) => Promise<Response>;

export type Answer = {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  error: { code: string; message: string; fields?: Record<string, string> } | undefined;
  response: Response;
};

/** Calls a route handler the way the browser does. */
export async function call(handler: Handler, options: CallOptions = {}): Promise<Answer> {
  const { method = 'POST', body, rawBody, cookie, params = {}, path = '/api/test' } = options;
  const headers = new Headers({ host: 'localhost:3000', origin: ORIGIN, 'x-kc': '1', 'x-forwarded-for': '203.0.113.7' });
  if (body !== undefined) headers.set('content-type', 'application/json');
  if (cookie) headers.set('cookie', cookie);
  for (const [name, value] of Object.entries(options.headers ?? {})) {
    if (value === undefined) headers.delete(name);
    else headers.set(name, value);
  }
  const request = new NextRequest(`${ORIGIN}${path}`, { method, headers, body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const response = await handler(request, { params: Promise.resolve(params) });
  const json = (await response.clone().json().catch(() => ({}))) as { data?: unknown; error?: Answer['error'] };
  return { status: response.status, data: json.data, error: json.error, response };
}

/** The session cookie an answer has set, ready for the next request. */
export function cookieFrom(answer: Answer): string {
  return (answer.response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

let counter = 0;

export async function makeUser(options: { age?: number; role?: 'user' | 'admin'; nickname?: string } = {}) {
  counter += 1;
  const nickname = options.nickname ?? `user${counter}`;
  const user = await db.user.create({
    data: {
      nickname,
      nicknameKey: nickname.toLowerCase(),
      email: `${nickname.toLowerCase()}@example.com`,
      // `age` is the age reached this year.
      birthYear: localYear() - (options.age ?? 18),
      passwordHash: 'not-a-real-hash',
      role: options.role ?? 'user',
    },
  });
  const { value } = await createSession(user.id);
  return { user, cookie: `${sessionCookieName()}=${value}` };
}

export async function makeProject(userId: string, name = 'Test'): Promise<string> {
  return (await db.project.create({ data: { userId, name } })).id;
}

type SentMail = { to: string; subject: string; text: string };

export function sentMails(): SentMail[] {
  const file = join(process.env.DATA_DIR ?? '', 'outbox.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line) as SentMail);
}

/** The secret at the end of the newest link sent to this address. */
export function tokenFromMail(to: string): string {
  const mail = sentMails().findLast((item) => item.to === to);
  const link = /https?:\/\/\S+/.exec(mail?.text ?? '')?.[0] ?? '';
  return link.split(/token=|\/consent\//)[1] ?? '';
}
