import { describe, expect, it } from 'vitest';
import { POST as deleteAccount } from '@/app/api/account/delete/route';
import { GET as exportAccount } from '@/app/api/account/export/route';
import { POST as signup } from '@/app/api/auth/signup/route';
import { DELETE as removeProject, PATCH as editProject } from '@/app/api/projects/[id]/route';
import { POST as createProject } from '@/app/api/projects/route';
import { db } from '@/lib/db';
import { setLimit } from '@/lib/limits';
import { call, cookieFrom, makeProject, makeUser } from '../helpers/app';

describe('projects', () => {
  it('can be created, renamed, annotated and deleted by the owner', async () => {
    const { user, cookie } = await makeUser();
    const { data } = await call(createProject, { cookie, body: { name: "  Kitob do'koni " } });
    const params = { id: data.id as string };
    expect((await call(editProject, { method: 'PATCH', cookie, params, body: { name: 'Yangi nom', notes: 'Savat tayyor' } })).status).toBe(200);
    expect(await db.project.findUniqueOrThrow({ where: params })).toMatchObject({ userId: user.id, name: 'Yangi nom', notes: 'Savat tayyor' });
    expect((await call(removeProject, { method: 'DELETE', cookie, params })).status).toBe(200);
    expect(await db.project.count({ where: { userId: user.id } })).toBe(0);
  });

  it('are invisible to other people and guests', async () => {
    const owner = await makeUser();
    const stranger = await makeUser();
    const params = { id: await makeProject(owner.user.id, 'Meniki') };
    expect((await call(editProject, { method: 'PATCH', cookie: stranger.cookie, params, body: { name: 'Buzdim' } })).status).toBe(404);
    expect((await call(removeProject, { method: 'DELETE', cookie: stranger.cookie, params })).status).toBe(404);
    expect((await call(removeProject, { method: 'DELETE', params })).status).toBe(401);
    expect((await db.project.findUniqueOrThrow({ where: params })).name).toBe('Meniki');
  });

  it('need a name and stop at the limit', async () => {
    const { cookie } = await makeUser();
    expect((await call(createProject, { cookie, body: { name: '   ' } })).error?.fields).toHaveProperty('name');
    await setLimit('projectsPerUser', 1);
    expect((await call(createProject, { cookie, body: { name: 'Bir' } })).status).toBe(200);
    const second = await call(createProject, { cookie, body: { name: 'Ikki' } });
    expect(second.error?.code).toBe('PROJECT_LIMIT');
    expect(second.error?.message).toContain('1 ta');
  });
});

describe('own data', () => {
  it('can be exported without secrets and deleted completely', async () => {
    const password = 'togri-parol-99';
    const cookie = cookieFrom(await call(signup, { body: { nickname: 'ketuvchi', email: 'ketuvchi@example.com', birthYear: 2011, password } }));
    const user = await db.user.findUniqueOrThrow({ where: { email: 'ketuvchi@example.com' } });
    await makeProject(user.id, 'Oxirgi loyiha');

    const file = await call(exportAccount, { method: 'GET', cookie });
    const text = await file.response.text();
    expect(text).toContain('Oxirgi loyiha');
    expect(text).not.toContain('argon2');
    expect(text).not.toContain('tokenHash');

    expect((await call(deleteAccount, { cookie, body: { password: 'xato' } })).error?.fields).toHaveProperty('password');
    expect((await call(deleteAccount, { cookie, body: { password } })).status).toBe(200);
    expect(await db.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await db.project.count({ where: { userId: user.id } })).toBe(0);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  });
});
