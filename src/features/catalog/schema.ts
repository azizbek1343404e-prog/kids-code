import { z } from 'zod';

export const CATEGORIES = ['hosting', 'database', 'ai', 'sms', 'email', 'maps', 'data', 'storage', 'domain', 'student', 'tools'] as const;
export type Category = (typeof CATEGORIES)[number];

export const YES_NO = ['yes', 'no', 'unknown'] as const;
export type YesNo = (typeof YES_NO)[number];

const text = (max: number) => z.string('FIELD_INVALID').trim().max(max, 'FIELD_INVALID');
const required = (max: number) => text(max).min(1, 'FIELD_INVALID');
const link = z.url({ protocol: /^https$/, error: 'LINK_INVALID' }).max(500, 'LINK_INVALID');
/** One point per line. Empty lines are dropped. */
const lines = (max: number) => text(max).transform((value) => value.split('\n').map((line) => line.trim()).filter(Boolean).join('\n'));

export const catalogSchema = z
  .object({
    name: required(80),
    slug: z.string('SLUG_INVALID').trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'SLUG_INVALID').max(60, 'SLUG_INVALID'),
    category: z.enum(CATEGORIES, 'FIELD_INVALID'),
    summary: required(300),
    gives: lines(1500).refine((value) => value.length > 0, 'FIELD_INVALID'),
    limits: lines(1500),
    duration: text(120),
    longTerm: z.boolean('FIELD_INVALID'),
    cardNeeded: z.enum(YES_NO, 'FIELD_INVALID'),
    minAge: z.number('FIELD_INVALID').int('FIELD_INVALID').min(0, 'FIELD_INVALID').max(30, 'FIELD_INVALID').nullable(),
    parentConsent: z.enum(YES_NO, 'FIELD_INVALID'),
    ageNote: text(300),
    officialUrl: link,
    sourceUrl: z.union([z.literal(''), link], 'LINK_INVALID'),
    /** 2026-12-26 or empty. */
    checkedAt: z.union([z.literal(''), z.iso.date()], 'FIELD_INVALID'),
    status: z.enum(['verified', 'unverified'], 'FIELD_INVALID'),
    alternativeSlug: text(60),
    hidden: z.boolean('FIELD_INVALID'),
  })
  .superRefine((item, context) => {
    // "Verified" is a promise: somebody read this page on this day.
    if (item.status === 'verified' && !item.sourceUrl) context.addIssue({ code: 'custom', path: ['sourceUrl'], message: 'SOURCE_NEEDED' });
    if (item.status === 'verified' && !item.checkedAt) context.addIssue({ code: 'custom', path: ['checkedAt'], message: 'CHECK_DATE_NEEDED' });
    if (item.checkedAt && Date.parse(item.checkedAt) > Date.now()) context.addIssue({ code: 'custom', path: ['checkedAt'], message: 'CHECK_DATE_NEEDED' });
  });

export type CatalogInput = z.infer<typeof catalogSchema>;
