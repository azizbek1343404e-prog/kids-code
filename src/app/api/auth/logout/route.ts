import { logoutSchema } from '@/features/account/schema';
import { endpoint } from '@/lib/api';
import { db } from '@/lib/db';
import { emptySessionCookie } from '@/lib/session';

export const POST = endpoint({ access: 'user', body: logoutSchema }, async ({ user, body, setCookie }) => {
  await db.session.deleteMany({ where: body.all ? { userId: user.id } : { id: user.sessionId } });
  setCookie(emptySessionCookie());
});
