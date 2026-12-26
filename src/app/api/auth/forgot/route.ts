import { forgotSchema } from '@/features/account/schema';
import { requestReset } from '@/features/account/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'anyone', body: forgotSchema }, async ({ body, address }) => {
  await requestReset(body.email, address);
});
