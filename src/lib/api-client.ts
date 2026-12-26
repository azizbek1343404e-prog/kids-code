'use client';

export type ApiProblem = { code: string; message: string; fields?: Record<string, string> };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: ApiProblem };

type Options = {
  method?: 'POST' | 'PATCH' | 'DELETE' | 'GET';
  /** Plain data becomes JSON, FormData is sent as a file upload. */
  body?: unknown;
  texts: { network: string; unexpected: string };
};

/** The one way the browser talks to our API. It never throws. */
export async function callApi<T = unknown>(path: string, { method = 'POST', body, texts }: Options): Promise<ApiResult<T>> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: { 'x-kc': '1', ...(body !== undefined && !isForm && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    return { ok: false, problem: { code: 'NETWORK', message: texts.network } };
  }
  try {
    const json = (await response.json()) as { data?: T; error?: ApiProblem };
    if (response.ok) return { ok: true, data: json.data as T };
    if (json.error) return { ok: false, problem: json.error };
  } catch {
    // Not JSON: something between us and the server answered instead.
  }
  return { ok: false, problem: { code: 'UNEXPECTED', message: texts.unexpected } };
}
