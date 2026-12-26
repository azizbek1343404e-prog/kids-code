import { resetSchema } from '@/features/account/schema';
import { resetPassword } from '@/features/account/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'anyone', body: resetSchema }, async ({ body, address, setCookie }) => {
  setCookie(await resetPassword(body.token, body.password, address));
});
