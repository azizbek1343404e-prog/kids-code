import type { z } from 'zod';
import { newPaymentSchema } from '@/features/lab/schema';
import { makePaymentLink } from '@/features/lab/service';
import { ownedProject } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint<'user', z.infer<typeof newPaymentSchema>, { id: string }>({ access: 'user', body: newPaymentSchema }, async ({ user, params, body }) => {
  await ownedProject(user.id, params.id);
  return { url: await makePaymentLink(params.id, body) };
});
