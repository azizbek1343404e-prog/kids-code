import { replay } from '@/features/lab/service';
import { ownedProject } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint<'user', undefined, { id: string; logId: string }>({ access: 'user' }, async ({ user, params }) => {
  await ownedProject(user.id, params.id);
  return { id: await replay(params.id, params.logId) };
});
