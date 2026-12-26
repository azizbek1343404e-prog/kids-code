import { changePasswordSchema } from '@/features/account/schema';
import { changePassword } from '@/features/account/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'user', body: changePasswordSchema }, async ({ user, body }) => {
  await changePassword(user, body.current, body.password);
});
