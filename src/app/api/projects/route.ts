import { createProject, createProjectSchema } from '@/features/projects/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'user', body: createProjectSchema }, async ({ user, body }) => {
  const project = await createProject(user.id, body.name);
  return { id: project.id };
});
