import { z } from 'zod';

/** Bytes of one file in the editor. */
export const MAX_CODE_LENGTH = 200_000;
const MAX_CHANGED_FILES = 50;

const codeFile = z.object({
  path: z.string('FIELD_INVALID').max(200, 'FIELD_INVALID'),
  text: z.string('FIELD_INVALID').refine((text) => Buffer.byteLength(text) <= MAX_CODE_LENGTH, 'CODE_LENGTH'),
});

export const codeSchema = z.object({
  files: z.array(codeFile).max(MAX_CHANGED_FILES, 'FIELD_INVALID'),
  remove: z.array(z.string('FIELD_INVALID').max(200, 'FIELD_INVALID')).max(MAX_CHANGED_FILES, 'FIELD_INVALID').default([]),
});
export type CodeInput = z.infer<typeof codeSchema>;

export const versionSchema = z.object({ versionId: z.string('FIELD_INVALID').max(40, 'FIELD_INVALID') });

export const publishSchema = versionSchema.extend({ slug: z.string('SLUG_FORMAT').trim().toLowerCase().max(60, 'SLUG_FORMAT').optional() });

export const siteStatusSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('take_down'), reason: z.string('TAKEDOWN_REASON').trim().min(3, 'TAKEDOWN_REASON').max(300, 'TAKEDOWN_REASON') }),
  z.object({ action: z.literal('restore') }),
]);
export type SiteStatusInput = z.infer<typeof siteStatusSchema>;
