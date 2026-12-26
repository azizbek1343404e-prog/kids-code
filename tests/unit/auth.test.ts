import { beforeAll, describe, expect, it } from 'vitest';
import { POST as forgot } from '@/app/api/auth/forgot/route';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { POST as changePassword } from '@/app/api/auth/password/route';
import { POST as reset } from '@/app/api/auth/reset/route';
import { POST as signup } from '@/app/api/auth/signup/route';
import { POST as createProject } from '@/app/api/projects/route';
import { safeNext } from '@/lib/auth';
import { db } from '@/lib/db';
import { localYear } from '@/lib/time';
import { call, cookieFrom, sentMails, tokenFromMail } from '../helpers/app';

const PASSWORD = 'togri-parol-99';
const person = (nickname: string, extra: Record<string, unknown> = {}) => ({ nickname, email: `${nickname}@example.com`, birthYear: '2011', password: PASSWORD, ...extra });
let address = 1;
/** Sign-ups are limited per address, so each test arrives from another one. */
const from = () => ({ 'x-forwarded-for': `198.51.100.${(address += 1)}` });
const join = (body: unknown) => call(signup, { body, headers: from() });
const isSignedIn = async (cookie: string) => (await call(createProject, { cookie, body: { name: 'x' } })).status === 200;

describe('sign-up', () => {
  it('creates an account with a hashed password and a protected session cookie', async () => {
    const answer = await join(person('Aziza', { email: ' Aziza@Example.com ' }));
    expect(answer.status).toBe(200);
    const header = answer.response.headers.get('set-cookie') ?? '';
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/SameSite=lax/i);
    const user = await db.user.findUniqueOrThrow({ where: { email: 'aziza@example.com' }, include: { sessions: true } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    // Only the hash of the session token is stored.
    expect(cookieFrom(answer)).not.toContain(user.sessions[0]?.tokenHash);
    expect(await isSignedIn(cookieFrom(answer))).toBe(true);
  });

  it.each([
    ['nickname', { nickname: 'ab' }],
    ['nickname', { nickname: '7up' }],
    ['nickname', { nickname: 'admin' }],
    ['email', { email: 'emas' }],
    ['birthYear', { birthYear: '11' }],
    ['birthYear', { birthYear: String(localYear() + 1) }],
    ['birthYear', { birthYear: String(localYear() - 11) }],
    ['password', { password: 'qisqa' }],
    ['password', { password: 'qwerty123' }],
    ['password', { password: '20110512' }],
    ['password', { password: 'Tekshir@example.com', email: 'tekshir@example.com' }],
  ])('refuses a wrong %s: %o', async (field, change) => {
    const answer = await join(person('tekshir', change));
    expect(answer.status).toBe(422);
    expect(Object.keys(answer.error?.fields ?? {})).toEqual([field]);
  });

  it('accepts somebody who turns 12 this year', async () => {
    expect((await join(person('kichik', { birthYear: String(localYear() - 12) }))).status).toBe(200);
  });

  it('refuses a used email and nickname, whatever the letter case', async () => {
    await join(person('Takror'));
    const sameEmail = await join(person('Boshqa', { email: 'TAKROR@example.com' }));
    expect(sameEmail.error?.fields).toHaveProperty('email');
    const sameName = await join(person('tAKROR', { email: 'yangi@example.com' }));
    expect(sameName.error?.fields).toHaveProperty('nickname');
  });

  it('limits sign-ups from one address', async () => {
    const headers = from();
    const codes = [];
    for (let i = 0; i < 12; i += 1) codes.push((await call(signup, { body: person(`x`, {}), headers })).status);
    // A wrong form never reaches the counter, a complete one does.
    expect(new Set(codes)).toEqual(new Set([422]));
    for (let i = 0; i < 10; i += 1) await call(signup, { body: person('admin'), headers });
    expect((await call(signup, { body: person('admin'), headers })).error?.code).toBe('RATE_LIMITED');
  });
});

describe('login', () => {
  beforeAll(async () => {
    await join(person('kirish'));
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await call(login, { body: { email: 'kirish@example.com', password: 'xato-parol' } });
    const unknown = await call(login, { body: { email: 'yoq@example.com', password: 'xato-parol' } });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.error).toEqual(wrong.error);
  });

  it('signs in and out; a signed-out cookie stops working on the server', async () => {
    const answer = await call(login, { body: { email: 'KIRISH@example.com', password: PASSWORD } });
    const cookie = cookieFrom(answer);
    expect(await isSignedIn(cookie)).toBe(true);
    expect((await call(logout, { cookie, body: {} })).status).toBe(200);
    expect(await isSignedIn(cookie)).toBe(false);
  });

  it('stops guessing after 10 tries, even from many addresses', async () => {
    await join(person('nishon'));
    let last;
    for (let i = 0; i < 11; i += 1) last = await call(login, { body: { email: 'nishon@example.com', password: `xato-${i}` }, headers: from() });
    expect(last?.status).toBe(429);
    expect(last?.error?.message).toMatch(/\d+ daqiqa/);
    // The right password does not help while the limit is active.
    expect((await call(login, { body: { email: 'nishon@example.com', password: PASSWORD }, headers: from() })).status).toBe(429);
  });

  it('refuses blocked accounts and their old sessions', async () => {
    const cookie = cookieFrom(await join(person('bloklangan')));
    await db.user.update({ where: { email: 'bloklangan@example.com' }, data: { status: 'blocked' } });
    expect(await isSignedIn(cookie)).toBe(false);
    expect((await call(login, { body: { email: 'bloklangan@example.com', password: PASSWORD } })).error?.code).toBe('ACCOUNT_BLOCKED');
  });

  it('refuses expired sessions', async () => {
    const cookie = cookieFrom(await join(person('eskirgan')));
    await db.session.updateMany({ where: { user: { email: 'eskirgan@example.com' } }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await isSignedIn(cookie)).toBe(false);
  });
});

describe('password reset and change', () => {
  it('works once, ends every session and makes the old password useless', async () => {
    const oldCookie = cookieFrom(await join(person('unutgan')));
    await call(forgot, { body: { email: 'unutgan@example.com' } });
    const token = tokenFromMail('unutgan@example.com');
    expect(token.length).toBeGreaterThan(30);

    const done = await call(reset, { body: { token, password: 'yangi-parol-55' } });
    expect(done.status).toBe(200);
    expect(await isSignedIn(oldCookie)).toBe(false);
    expect(await isSignedIn(cookieFrom(done))).toBe(true);
    expect((await call(login, { body: { email: 'unutgan@example.com', password: PASSWORD } })).status).toBe(401);
    expect((await call(reset, { body: { token, password: 'uchinchi-parol-1' } })).error?.code).toBe('RESET_INVALID');
  });

  it('refuses an expired link', async () => {
    await join(person('kechikkan'));
    await call(forgot, { body: { email: 'kechikkan@example.com' } });
    await db.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });
    const answer = await call(reset, { body: { token: tokenFromMail('kechikkan@example.com'), password: 'yangi-parol-55' } });
    expect(answer.status).toBe(410);
  });

  it('does not tell whether an email has an account', async () => {
    const before = sentMails().length;
    const unknown = await call(forgot, { body: { email: 'hechkim@example.com' } });
    expect(unknown.status).toBe(200);
    expect(sentMails()).toHaveLength(before);
  });

  it('needs the current password for a change and keeps only this session', async () => {
    const cookie = cookieFrom(await join(person('almashuv')));
    const other = cookieFrom(await call(login, { body: { email: 'almashuv@example.com', password: PASSWORD } }));
    expect((await call(changePassword, { cookie, body: { current: 'xato', password: 'yangi-parol-55' } })).error?.fields).toHaveProperty('current');
    expect((await call(changePassword, { cookie, body: { current: PASSWORD, password: 'yangi-parol-55' } })).status).toBe(200);
    expect(await isSignedIn(cookie)).toBe(true);
    expect(await isSignedIn(other)).toBe(false);
  });
});

describe('cross-site protection', () => {
  const body = { email: 'kirish@example.com', password: PASSWORD };

  it.each([
    ['another site', { origin: 'https://yomon.example' }],
    ['a sandboxed page', { origin: 'null' }],
    ['no custom header', { 'x-kc': undefined }],
    ['no origin at all', { origin: undefined }],
    ['a user site on our own server', { origin: 'http://qiziq.sites.localhost:3000' }],
  ])('refuses a write from %s', async (_name, headers) => {
    expect((await call(login, { body, headers })).error?.code).toBe('BAD_ORIGIN');
  });

  it('accepts a browser that sends only Sec-Fetch-Site', async () => {
    expect((await call(login, { body, headers: { origin: undefined, 'sec-fetch-site': 'same-origin' } })).status).toBe(200);
  });

  it('refuses bodies that are not JSON or are too large', async () => {
    expect((await call(login, { rawBody: 'email=a', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).error?.code).toBe('BAD_REQUEST');
    expect((await call(login, { rawBody: '{oops', headers: { 'content-type': 'application/json' } })).error?.code).toBe('BAD_REQUEST');
    expect((await call(login, { body: { email: 'a'.repeat(70_000) } })).error?.code).toBe('BAD_REQUEST');
  });

  it.each([
    ['//evil.example', '/dashboard'],
    ['https://evil.example', '/dashboard'],
    ['/\\evil.example', '/dashboard'],
    [undefined, '/dashboard'],
    ['/projects/1?tab=lab', '/projects/1?tab=lab'],
  ])('after login only local paths are followed: %s', (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});
