import { z } from 'zod';
import { emailField } from '@/features/account/schema';
import { requestConsent } from '@/features/consent/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'user', body: z.object({ parentEmail: emailField }) }, async ({ user, body }) => {
  await requestConsent(user, body.parentEmail);
});
