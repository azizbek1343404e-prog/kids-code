import { z } from 'zod';

/** Everything that can be configured from outside. Documented in .env.example. */
const schema = z.object({
  APP_ENV: z.enum(['development', 'test', 'production']),
  APP_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  APP_SECRET: z.string().min(32),
  DATABASE_URL: z.string().min(1),
  DATA_DIR: z.string().min(1),
  /** Host (with port) that serves user sites. Must never share cookies with APP_URL. */
  SITES_HOST: z.string().regex(/^[a-z0-9.-]+(:\d+)?$/),
  /** How many reverse proxies stand in front of the app. Needed to read the visitor's address safely. */
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5),
  SUPPORT_EMAIL: z.string(),
  MIN_AGE: z.coerce.number().int().min(6).max(18),
  CONSENT_AGE: z.coerce.number().int().min(13).max(18),
  LAB_DEV_HOSTS: z.string().transform((list) => list.split(',').map((host) => host.trim().toLowerCase()).filter(Boolean)),
  /** Without a key the mentor answers with ready lessons and nothing leaves the server. */
  ANTHROPIC_API_KEY: z.string(),
  MENTOR_MODEL: z.string().regex(/^[\w.-]+$/),
});

export type Env = z.infer<typeof schema>;

const DEV_SECRET = 'development-only-secret-change-me-please';

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const raw = process.env;
  const appEnv = raw.APP_ENV ?? (raw.NODE_ENV === 'production' ? 'production' : raw.NODE_ENV === 'test' ? 'test' : 'development');
  const parsed = schema.safeParse({
    APP_ENV: appEnv,
    APP_URL: raw.APP_URL || 'http://localhost:3000',
    APP_SECRET: raw.APP_SECRET || (appEnv === 'production' ? '' : DEV_SECRET),
    DATABASE_URL: raw.DATABASE_URL || 'file:./data/dev.db',
    DATA_DIR: raw.DATA_DIR || './data',
    SITES_HOST: (raw.SITES_HOST || 'sites.localhost:3000').toLowerCase(),
    TRUSTED_PROXY_HOPS: raw.TRUSTED_PROXY_HOPS || 0,
    SUPPORT_EMAIL: raw.SUPPORT_EMAIL ?? '',
    MIN_AGE: raw.MIN_AGE || 12,
    // A lawyer must confirm this age before launch. See PROGRESS.md.
    CONSENT_AGE: raw.CONSENT_AGE || 16,
    LAB_DEV_HOSTS: raw.LAB_DEV_HOSTS ?? '',
    ANTHROPIC_API_KEY: raw.ANTHROPIC_API_KEY?.trim() ?? '',
    MENTOR_MODEL: raw.MENTOR_MODEL?.trim() || 'claude-opus-5-6',
  });
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Wrong environment settings. Compare .env with .env.example.\n${problems}`);
  }
  cached = parsed.data;
  if (cached.APP_ENV === 'production') {
    cached = { ...cached, LAB_DEV_HOSTS: [] };
    if (cached.APP_SECRET === DEV_SECRET) throw new Error('APP_SECRET must be a private random value in production.');
  }
  return cached;
}

/** Tests change process.env and need a fresh read. */
export function resetEnvForTests(): void {
  cached = undefined;
}

export const isHttps = (): boolean => env().APP_URL.startsWith('https://');
