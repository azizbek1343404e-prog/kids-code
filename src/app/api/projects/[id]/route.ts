import type { z } from 'zod';
import { deleteProject, updateProject, updateProjectSchema } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

type Params = { id: string };

export const PATCH = endpoint<'user', z.infer<typeof updateProjectSchema>, Params>({ access: 'user', body: updateProjectSchema }, async ({ user, params, body }) => {
  await updateProject(user.id, params.id, body);
});

export const DELETE = endpoint<'user', undefined, Params>({ access: 'user' }, async ({ user, params }) => {
  await deleteProject(user.id, params.id);
});
