import 'server-only';
import { z } from 'zod';
import { removingFiles } from '@/features/hosting/storage';
import type { Project } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { getLimit } from '@/lib/limits';

export const MAX_NOTES = 4000;

const nameField = z.string('PROJECT_NAME').trim().min(1, 'PROJECT_NAME').max(60, 'PROJECT_NAME');
export const createProjectSchema = z.object({ name: nameField });
export const updateProjectSchema = z.object({
  name: nameField.optional(),
  notes: z.string('NOTES_LENGTH').max(MAX_NOTES, 'NOTES_LENGTH').optional(),
});

/** Somebody else's project looks exactly like a missing one, so ids cannot be tried out. */
export async function ownedProject(userId: string, projectId: string): Promise<Project> {
  const project = await db.project.findFirst({ where: { id: projectId, userId } });
  if (!project) throw new AppError('NOT_FOUND');
  return project;
}

export async function createProject(userId: string, name: string): Promise<Project> {
  const max = await getLimit('projectsPerUser');
  if ((await db.project.count({ where: { userId } })) >= max) throw new AppError('PROJECT_LIMIT', { values: { max } });
  return db.project.create({ data: { userId, name } });
}

export async function updateProject(userId: string, projectId: string, data: z.infer<typeof updateProjectSchema>): Promise<void> {
  await ownedProject(userId, projectId);
  await db.project.update({ where: { id: projectId }, data });
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  await ownedProject(userId, projectId);
  await removingFiles({ version: { site: { projectId } } }, () => db.project.delete({ where: { id: projectId } }));
}
