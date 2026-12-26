import { describe, expect, it } from 'vitest';
import { POST as decide } from '@/app/api/consent/[token]/route';
import { POST as ask } from '@/app/api/consent/route';
import { sameMailbox } from '@/features/account/schema';
import { mayUsePublicFeatures } from '@/features/consent/service';
import { lowestAge, needsConsent } from '@/lib/age';
import { db } from '@/lib/db';
import { call, makeUser, tokenFromMail } from '../helpers/app';

describe('age', () => {
  it('uses the lowest possible age', () => {
    expect(lowestAge(2010, 2026)).toBe(15);
    expect(needsConsent(2010, 2026)).toBe(true);
    expect(needsConsent(2009, 2026)).toBe(false);
  });
});

describe('parent consent', () => {
  it('opens public features only after the parent agrees, and closes them again', async () => {
    const { user, cookie } = await makeUser({ age: 14 });
    expect(await mayUsePublicFeatures(user)).toBe(false);

    expect((await call(ask, { cookie, body: { parentEmail: 'ona@example.com' } })).status).toBe(200);
    expect(await mayUsePublicFeatures(user)).toBe(false);
    const token = tokenFromMail('ona@example.com');

    expect((await call(decide, { params: { token }, body: { decision: 'grant' } })).data).toEqual({ status: 'granted' });
    expect(await mayUsePublicFeatures(user)).toBe(true);
    // The child cannot replace the parent's answer with a new request.
    expect((await call(ask, { cookie, body: { parentEmail: 'boshqa@example.com' } })).status).toBe(409);

    await db.portfolio.create({ data: { userId: user.id, isPublic: true } });
    const project = await db.project.create({ data: { userId: user.id, name: 'Sayt' } });
    await db.site.create({ data: { projectId: project.id, slug: 'ochiq', status: 'live' } });
    await call(decide, { params: { token }, body: { decision: 'withdraw' } });
    expect(await mayUsePublicFeatures(user)).toBe(false);
    expect((await db.portfolio.findUniqueOrThrow({ where: { userId: user.id } })).isPublic).toBe(false);
    expect((await db.site.findUniqueOrThrow({ where: { slug: 'ochiq' } })).status).toBe('draft');
  });

  it('does not accept the user as their own parent', async () => {
    const { user, cookie } = await makeUser({ age: 14 });
    const answer = await call(ask, { cookie, body: { parentEmail: user.email.replace('@', '+ota@') } });
    expect(answer.error?.fields).toHaveProperty('parentEmail');
    expect(sameMailbox('a.b.c+x@gmail.com', 'ABC@googlemail.com')).toBe(true);
    expect(sameMailbox('ona@mail.uz', 'ota@mail.uz')).toBe(false);
  });

  it('refuses unknown links and limits requests', async () => {
    expect((await call(decide, { params: { token: 'yoq' }, body: { decision: 'grant' } })).status).toBe(410);
    const { cookie } = await makeUser({ age: 13 });
    const codes = [];
    for (let i = 0; i < 4; i += 1) codes.push((await call(ask, { cookie, body: { parentEmail: 'ota@example.com' } })).status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });

  it('is not needed from the consent age', async () => {
    const { user, cookie } = await makeUser({ age: 17 });
    expect(await mayUsePublicFeatures(user)).toBe(true);
    expect((await call(ask, { cookie, body: { parentEmail: 'ona@example.com' } })).status).toBe(409);
  });
});
