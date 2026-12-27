import { z } from 'zod';

/** Reasons a visitor can choose, by what is reported. Texts: src/locales/uz/reports.ts. */
export const REASONS = {
  catalog: ['changed', 'rules', 'broken', 'closed', 'other'],
  site: ['phishing', 'personal', 'abuse', 'adult', 'other'],
  portfolio: ['personal', 'abuse', 'adult', 'other'],
  mentor: ['wrong', 'harmful', 'asks', 'adult', 'other'],
} as const;

export type ReportKind = keyof typeof REASONS;
export type ReportReason = (typeof REASONS)[ReportKind][number];
export const REPORT_KINDS = Object.keys(REASONS) as ReportKind[];
export const MAX_REPORT_DETAILS = 500;

export const reportSchema = z
  .object({
    kind: z.enum(REPORT_KINDS as [ReportKind, ...ReportKind[]], 'FIELD_INVALID'),
    targetId: z.string('FIELD_INVALID').min(1, 'FIELD_INVALID').max(80, 'FIELD_INVALID'),
    reason: z.string('REPORT_REASON'),
    details: z.string('FIELD_INVALID').trim().max(MAX_REPORT_DETAILS, 'FIELD_INVALID').default(''),
  })
  .refine((report) => (REASONS[report.kind] as readonly string[]).includes(report.reason), { path: ['reason'], message: 'REPORT_REASON' });

export type ReportInput = z.infer<typeof reportSchema>;
