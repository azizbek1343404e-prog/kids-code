'use client';

export type ApiProblem = { code: string; message: string; fields?: Record<string, string> };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: ApiProblem };

type Texts = { network: string; unexpected: string };

function readAnswer<T>(ok: boolean, body: string, texts: Texts): ApiResult<T> {
  try {
    const json = JSON.parse(body) as { data?: T; error?: ApiProblem };
    if (ok) return { ok: true, data: json.data as T };
    if (json.error) return { ok: false, problem: json.error };
  } catch {
    // Not JSON: something between us and the server answered instead.
  }
  return { ok: false, problem: { code: 'UNEXPECTED', message: texts.unexpected } };
}

/** The one way the browser talks to our API. It never throws. */
export async function callApi<T = unknown>(path: string, { method = 'POST', body, texts }: { method?: 'POST' | 'PATCH' | 'DELETE' | 'GET'; body?: unknown; texts: Texts }): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: { 'x-kc': '1', ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return readAnswer(response.ok, await response.text(), texts);
  } catch {
    return { ok: false, problem: { code: 'NETWORK', message: texts.network } };
  }
}

/** Sends one file as it is. fetch() still cannot say how much has arrived, this can. */
export function sendFile<T>(path: string, file: Blob, { texts, onProgress }: { texts: Texts; onProgress?: (percent: number) => void }): Promise<ApiResult<T>> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open('POST', path);
    request.setRequestHeader('x-kc', '1');
    request.setRequestHeader('content-type', file.type || 'application/octet-stream');
    request.upload.onprogress = (event) => event.lengthComputable && onProgress?.(Math.round((event.loaded / event.total) * 100));
    request.onload = () => resolve(readAnswer(request.status >= 200 && request.status < 300, request.responseText, texts));
    request.onerror = () => resolve({ ok: false, problem: { code: 'NETWORK', message: texts.network } });
    request.send(file);
  });
}
