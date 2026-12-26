import type { Messages } from '@/lib/i18n';

export type ErrorCode = keyof Messages['errors'];

const STATUS: Partial<Record<ErrorCode, number>> = {
  VALIDATION: 422,
  UNAUTHENTICATED: 401,
  WRONG_CREDENTIALS: 401,
  FORBIDDEN: 403,
  BAD_ORIGIN: 403,
  ACCOUNT_BLOCKED: 403,
  CONSENT_REQUIRED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PROJECT_LIMIT: 409,
  LAB_NOT_READY: 409,
  LAB_ENDPOINT_MISSING: 409,
  PAYMENT_CLOSED: 409,
  SITE_LIMIT: 409,
  SITE_TAKEN_DOWN: 409,
  ZIP_TOO_BIG: 413,
  RESET_INVALID: 410,
  CONSENT_INVALID: 410,
  RATE_LIMITED: 429,
  MENTOR_LIMIT: 429,
  LAB_BAD_LINK: 400,
  SERVER: 500,
};

type Options = {
  /** Values for {placeholders} in the text. */
  values?: Record<string, string | number>;
  /** Field name to error code. */
  fields?: Record<string, ErrorCode>;
};

/** An expected problem with a text the user can act on. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly values: Record<string, string | number>;
  readonly fields?: Record<string, ErrorCode>;

  constructor(code: ErrorCode, options: Options = {}) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = STATUS[code] ?? 422;
    this.values = options.values ?? {};
    this.fields = options.fields;
  }
}

/** One wrong field. */
export const fieldError = (field: string, code: ErrorCode, values?: Record<string, string | number>): AppError =>
  new AppError('VALIDATION', { fields: { [field]: code }, values });
