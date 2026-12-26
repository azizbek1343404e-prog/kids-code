import { loginSchema } from '@/features/account/schema';
import { logIn } from '@/features/account/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'anyone', body: loginSchema }, async ({ body, address, setCookie }) => {
  setCookie(await logIn(body.email, body.password, address));
});
