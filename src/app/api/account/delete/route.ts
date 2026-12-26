import { deleteAccountSchema } from '@/features/account/schema';
import { deleteAccount } from '@/features/account/service';
import { endpoint } from '@/lib/api';
import { emptySessionCookie } from '@/lib/session';

export const POST = endpoint({ access: 'user', body: deleteAccountSchema }, async ({ user, body, setCookie }) => {
  await deleteAccount(user, body.password);
  setCookie(emptySessionCookie());
});
