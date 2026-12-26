import { clearLogs } from '@/features/lab/service';
import { ownedProject } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

export const DELETE = endpoint<'user', undefined, { id: string }>({ access: 'user' }, async ({ user, params }) => {
  await ownedProject(user.id, params.id);
  await clearLogs(params.id);
});
