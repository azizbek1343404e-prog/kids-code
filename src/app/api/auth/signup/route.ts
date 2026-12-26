import { signUpSchema } from '@/features/account/schema';
import { signUp } from '@/features/account/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'anyone', body: signUpSchema }, async ({ body, address, setCookie }) => {
  setCookie(await signUp(body, address));
});
