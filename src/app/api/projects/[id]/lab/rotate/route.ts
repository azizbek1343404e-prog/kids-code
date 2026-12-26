import { rotateKeys } from '@/features/lab/service';
import { ownedProject } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint<'user', undefined, { id: string }>({ access: 'user' }, async ({ user, params }) => {
  await ownedProject(user.id, params.id);
  await rotateKeys(params.id);
});
