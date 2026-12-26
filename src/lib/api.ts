import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import type { z } from 'zod';
import { AppError, type ErrorCode } from '@/lib/errors';
import { format, getMessages, type Messages } from '@/lib/i18n';
import { assertSameOrigin, clientAddress } from '@/lib/request';
import { readSession, sessionCookieName, type CookieToSet, type SessionUser } from '@/lib/session';

type Access = 'anyone' | 'user' | 'admin';

type Context<A extends Access, B, P> = {
  req: NextRequest;
  params: P;
  body: B;
  user: A extends 'anyone' ? SessionUser | null : SessionUser;
  /** Visitor's network address, only for rate limits. */
  address: string;
  t: Messages;
  setCookie: (cookie: CookieToSet) => void;
};

type Options<A extends Access, B> = {
  access: A;
  body?: z.ZodType<B>;
  /** Largest accepted JSON body. */
  maxBytes?: number;
};

const DEFAULT_MAX_BYTES = 64 * 1024;

export type ApiFailure = { error: { code: string; message: string; fields?: Record<string, string> } };

function failure(error: AppError, t: Messages): NextResponse {
  const text = (code: ErrorCode): string => format(t.errors[code], error.values);
  const fields = error.fields && Object.fromEntries(Object.entries(error.fields).map(([name, code]) => [name, text(code)]));
  const body: ApiFailure = { error: { code: error.code, message: text(error.code), ...(fields && { fields }) } };
  return NextResponse.json(body, { status: error.status, headers: { 'cache-control': 'no-store' } });
}

function validationError(error: z.ZodError, t: Messages): AppError {
  const fields: Record<string, ErrorCode> = {};
  for (const issue of error.issues) {
    const name = String(issue.path[0] ?? 'form');
    // Schemas use error codes as messages; anything else is a value no form of ours would send.
    fields[name] ??= issue.message in t.errors ? (issue.message as ErrorCode) : 'FIELD_INVALID';
  }
  return new AppError('VALIDATION', { fields });
}

async function readJson(req: NextRequest, maxBytes: number): Promise<unknown> {
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new AppError('BAD_REQUEST');
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) throw new AppError('BAD_REQUEST');
  const text = await req.text();
  if (Buffer.byteLength(text) > maxBytes) throw new AppError('BAD_REQUEST');
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError('BAD_REQUEST');
  }
}

/** Reads an uploaded file and stops as soon as it is larger than allowed. */
export async function readUpload(req: NextRequest, maxBytes: number, tooBig: AppError): Promise<Buffer> {
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) throw tooBig;
  const chunks: Uint8Array[] = [];
  let size = 0;
  // Leaving the loop also tells the browser that the rest is not needed.
  for await (const chunk of req.body ?? []) {
    size += chunk.length;
    if (size > maxBytes) throw tooBig;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Wraps every route handler: same-origin check, session, role, body validation, error texts.
 * Handlers return plain data ({ data: … } is added here) or a full Response.
 */
export function endpoint<A extends Access, B = undefined, P = Record<string, never>>(
  options: Options<A, B>,
  handler: (context: Context<A, B, P>) => Promise<unknown>,
) {
  return async (req: NextRequest, route: { params: Promise<P> }): Promise<Response> => {
    const t = getMessages();
    const cookiesToSet: CookieToSet[] = [];
    let response: Response;
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') assertSameOrigin(req.headers);
      const user = await readSession(req.cookies.get(sessionCookieName())?.value);
      if (options.access !== 'anyone' && !user) throw new AppError('UNAUTHENTICATED');
      // The same answer as for a wrong address: admin tools stay invisible.
      if (options.access === 'admin' && user?.role !== 'admin') throw new AppError('NOT_FOUND');

      let body = undefined as B;
      if (options.body) {
        const parsed = options.body.safeParse(await readJson(req, options.maxBytes ?? DEFAULT_MAX_BYTES));
        if (!parsed.success) throw validationError(parsed.error, t);
        body = parsed.data;
      }

      const result = await handler({
        req,
        params: await route.params,
        body,
        user: user as Context<A, B, P>['user'],
        address: clientAddress(req.headers),
        t,
        setCookie: (cookie) => cookiesToSet.push(cookie),
      });
      response = result instanceof Response ? result : NextResponse.json({ data: result ?? null }, { headers: { 'cache-control': 'no-store' } });
    } catch (error) {
      if (error instanceof AppError) {
        response = failure(error, t);
      } else {
        // The details stay in the server log, never in the answer.
        console.error(`[api] ${req.method} ${req.nextUrl.pathname} failed`, error);
        response = failure(new AppError('SERVER'), t);
      }
    }
    for (const { name, value, ...rest } of cookiesToSet) {
      (response as NextResponse).cookies.set(name, value, rest);
    }
    return response;
  };
}
