import type { z } from 'zod';
import { serverSchema } from '@/features/lab/schema';
import { createLab, saveServer } from '@/features/lab/service';
import { ownedProject } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

type Params = { id: string };

export const POST = endpoint<'user', undefined, Params>({ access: 'user' }, async ({ user, params }) => {
  await ownedProject(user.id, params.id);
  await createLab(params.id);
});

export const PATCH = endpoint<'user', z.infer<typeof serverSchema>, Params>({ access: 'user', body: serverSchema }, async ({ user, params, body }) => {
  await ownedProject(user.id, params.id);
  await saveServer(params.id, body);
});
