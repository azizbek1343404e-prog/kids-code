import 'server-only';
import { db } from '@/lib/db';

type Rule = { value: number; min: number; max: number };

/** Limits an administrator can change while the app is running. Texts: src/locales/uz/admin.ts. */
export const LIMITS = {
  projectsPerUser: { value: 10, min: 1, max: 100 },
  sitesPerUser: { value: 3, min: 0, max: 50 },
  zipMb: { value: 10, min: 1, max: 20 }, // not more than proxyClientMaxBodySize in next.config.ts
  unpackedMb: { value: 25, min: 1, max: 200 },
  fileMb: { value: 5, min: 1, max: 50 },
  filesPerSite: { value: 200, min: 1, max: 2000 },
  versionsPerSite: { value: 5, min: 2, max: 20 },
  labPaymentsPerHour: { value: 60, min: 1, max: 1000 },
  labChecksPerHour: { value: 30, min: 1, max: 200 },
  labLogsPerProject: { value: 300, min: 50, max: 5000 },
  mentorQuestionsPerDay: { value: 20, min: 0, max: 500 },
  mentorUsdPerMonth: { value: 5, min: 0, max: 2000 }, // the column counts millionths of a dollar in 32 bits
} satisfies Record<string, Rule>;

export type LimitKey = keyof typeof LIMITS;

/** Defaults for the two mentor limits can also come from .env, before any admin exists. */
function fallback(key: LimitKey): number {
  const fromEnv = { mentorQuestionsPerDay: process.env.MENTOR_QUESTIONS_PER_DAY, mentorUsdPerMonth: process.env.MENTOR_USD_PER_MONTH } as Partial<Record<LimitKey, string>>;
  const raw = Number(fromEnv[key] || Number.NaN);
  const { value, min, max } = LIMITS[key];
  return Number.isInteger(raw) && raw >= min && raw <= max ? raw : value;
}

export async function getLimit(key: LimitKey): Promise<number> {
  const row = await db.setting.findUnique({ where: { key: `limit:${key}` } });
  return row ? Number(row.value) : fallback(key);
}

export async function getAllLimits(): Promise<Record<LimitKey, number>> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: 'limit:' } } });
  const saved = new Map(rows.map((row) => [row.key.slice('limit:'.length), Number(row.value)]));
  const keys = Object.keys(LIMITS) as LimitKey[];
  return Object.fromEntries(keys.map((key) => [key, saved.get(key) ?? fallback(key)])) as Record<LimitKey, number>;
}

export async function setLimit(key: LimitKey, value: number): Promise<void> {
  const data = { value: String(value) };
  await db.setting.upsert({ where: { key: `limit:${key}` }, create: { key: `limit:${key}`, ...data }, update: data });
}
