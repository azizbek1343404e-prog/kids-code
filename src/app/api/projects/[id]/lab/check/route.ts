import { checkSchema, type CheckRequest } from '@/features/lab/schema';
import { checkIntegration } from '@/features/lab/service';
import { ownedProject } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint<'user', CheckRequest, { id: string }>({ access: 'user', body: checkSchema }, async ({ user, params, body }) => {
  await ownedProject(user.id, params.id);
  return checkIntegration(params.id, body);
});
