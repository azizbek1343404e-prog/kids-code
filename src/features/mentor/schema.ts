import { z } from 'zod';

/** Long enough for a full traceback. */
export const MAX_MESSAGE = 2000;

/** Messages kept for one person. Older ones are deleted. */
export const KEPT_MESSAGES = 60;

const id = z.string('FIELD_INVALID').min(1, 'FIELD_INVALID').max(80, 'FIELD_INVALID');

export const mentorSchema = z
  .object({
    message: z.string('MENTOR_MESSAGE').trim().min(1, 'MENTOR_MESSAGE').max(MAX_MESSAGE, 'MENTOR_MESSAGE'),
    projectId: id.optional(),
    /** An entry of that project's Payment Lab log. */
    logId: id.optional(),
  })
  .refine((input) => !input.logId || input.projectId, { path: ['projectId'], message: 'FIELD_INVALID' });

export type MentorInput = z.infer<typeof mentorSchema>;
