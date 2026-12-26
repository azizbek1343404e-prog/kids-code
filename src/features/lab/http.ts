import 'server-only';
import { lookup, Resolver } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import { isAllowedPort, isPublicAddress } from './addresses';
import type { CallProblem } from './types';

/**
 * The only place that sends requests to addresses written by users.
 * A name is resolved first, every address behind it must be public, and the connection goes to the
 * address that was checked. So neither a private address, nor a second DNS answer, nor a redirect can
 * reach our own network.
 */

export const TIMEOUT_MS = 10_000;
export const MAX_ANSWER_BYTES = 64 * 1024;
const MAX_REDIRECTS = 3;
const MAX_ADDRESSES = 3;

export type HttpCall = { url: string; method?: 'POST' | 'GET'; headers?: Record<string, string>; body?: string };
export type HttpOutcome = { durationMs: number; headers: Record<string, string>; body: string } & (
  | { status: number; problem?: undefined }
  | { status?: undefined; problem: CallProblem }
);

type Options = {
  /** Exact host:port pairs that skip the address check. Always empty in production (src/config/env.ts). */
  devHosts?: readonly string[];
  timeoutMs?: number;
  maxBytes?: number;
  /** Tests replace DNS. */
  resolve?: (hostname: string) => Promise<string[]>;
};

export class CallError extends Error {
  constructor(readonly problem: CallProblem) {
    super(problem);
  }
}

const portOf = (url: URL): number => Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
const hostnameOf = (url: URL): string => url.hostname.replace(/^\[|\]$/g, '');
const isDevHost = (url: URL, devHosts: readonly string[]): boolean => devHosts.includes(`${url.hostname}:${portOf(url)}`);

/** Everything that can be decided without asking DNS. Also used when an address is saved. */
export function checkUrl(raw: string | URL, devHosts: readonly string[] = []): URL {
  // The URL parser turns tricks such as http://2130706433 or http://0x7f.1 into normal addresses.
  if (!URL.canParse(String(raw))) throw new CallError('URL_INVALID');
  const url = new URL(String(raw));
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password || !url.hostname) throw new CallError('URL_INVALID');
  if (isDevHost(url, devHosts)) return url;
  if (!isAllowedPort(portOf(url))) throw new CallError('PORT_BLOCKED');
  const hostname = hostnameOf(url);
  if (isIP(hostname) ? !isPublicAddress(hostname) : /(^|\.)(localhost|local|internal|lan|home|arpa)\.?$/i.test(hostname)) throw new CallError('ADDRESS_BLOCKED');
  return url;
}

const dns = new Resolver({ timeout: 2500, tries: 2 });

/** Asks DNS directly: it has its own time limit and never blocks the worker threads of the server. */
async function askDns(hostname: string): Promise<string[]> {
  const answers = await Promise.allSettled([dns.resolve4(hostname), dns.resolve6(hostname)]);
  const found = answers.flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []));
  if (found.length === 0) throw new CallError('DNS_FAILED');
  return found;
}

/** "localhost" is known to the operating system, not to DNS. Only for LAB_DEV_HOSTS. */
const askSystem = async (hostname: string): Promise<string[]> => (await lookup(hostname, { all: true })).map((entry) => entry.address);

async function addressesFor(url: URL, { devHosts = [], resolve }: Options): Promise<string[]> {
  const hostname = hostnameOf(url);
  const isDev = isDevHost(url, devHosts);
  const addresses = isIP(hostname) ? [hostname] : await (resolve ?? (isDev ? askSystem : askDns))(hostname);
  // One private address among public ones is already an attack.
  if (!isDev && !addresses.every(isPublicAddress)) throw new CallError('ADDRESS_BLOCKED');
  // IPv4 first: many servers, ours included, have no working IPv6 route.
  return addresses.toSorted((a, b) => isIP(a) - isIP(b)).slice(0, MAX_ADDRESSES);
}

type Hop = { status: number; headers: Record<string, string>; body: string };

function connect(url: URL, address: string, call: Required<HttpCall>, maxBytes: number, signal: AbortSignal): Promise<Hop> {
  const secure = url.protocol === 'https:';
  const hostname = hostnameOf(url);
  return new Promise((resolve, reject) => {
    const request = (secure ? https : http).request(
      {
        host: address,
        port: portOf(url),
        // The certificate must belong to the name the user wrote, not to the address.
        ...(secure && !isIP(hostname) && { servername: hostname }),
        path: url.pathname + url.search,
        method: call.method,
        headers: {
          ...call.headers,
          host: url.host,
          'accept-encoding': 'identity',
          connection: 'close',
          ...(call.method === 'POST' && { 'content-length': String(Buffer.byteLength(call.body)) }),
        },
        agent: false,
        signal,
      },
      (response) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size <= maxBytes) return void chunks.push(chunk);
          reject(new CallError('RESPONSE_TOO_LARGE'));
          request.destroy();
        });
        response.on('error', reject);
        response.on('end', () => {
          const headers = Object.fromEntries(Object.entries(response.headers).map(([name, value]) => [name, String(value)]));
          // Databases cannot store a zero byte in text.
          const body = Buffer.concat(chunks).toString('utf8').replaceAll('\u0000', '\uFFFD');
          resolve({ status: response.statusCode ?? 0, headers, body });
        });
      },
    );
    request.on('error', reject);
    request.end(call.method === 'POST' ? call.body : undefined);
  });
}

const NOT_CONNECTED = new Set(['ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'EADDRNOTAVAIL', 'EAFNOSUPPORT']);

async function hop(url: URL, call: Required<HttpCall>, options: Options, signal: AbortSignal): Promise<Hop> {
  const aborted = new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  aborted.catch(() => {});
  const addresses = await Promise.race([addressesFor(url, options), aborted]);
  let last: unknown;
  for (const address of addresses) {
    try {
      return await connect(url, address, call, options.maxBytes ?? MAX_ANSWER_BYTES, signal);
    } catch (error) {
      last = error;
      // The next address is tried only when nothing was sent yet.
      if (!NOT_CONNECTED.has((error as NodeJS.ErrnoException).code ?? '')) break;
    }
  }
  throw last;
}

function problemOf(error: unknown): CallProblem {
  if (error instanceof CallError) return error.problem;
  const { code = '', name = '' } = error as NodeJS.ErrnoException;
  if (name === 'TimeoutError' || name === 'AbortError' || code === 'ETIMEDOUT') return 'TIMEOUT';
  if (/^(ENOTFOUND|EAI_)/.test(code)) return 'DNS_FAILED';
  if (/CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO|EPROTO/.test(code)) return 'TLS_FAILED';
  return 'CONNECT_FAILED';
}

/** Sends one request. Never throws: problems come back as codes that have a text for the user. */
export async function sendHttp(input: HttpCall, options: Options = {}): Promise<HttpOutcome> {
  const started = performance.now();
  const signal = AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS);
  const elapsed = () => Math.round(performance.now() - started);
  try {
    let url = checkUrl(input.url, options.devHosts);
    let call: Required<HttpCall> = { url: input.url, method: input.method ?? 'POST', headers: input.headers ?? {}, body: input.body ?? '' };
    for (let redirects = 0; ; redirects += 1) {
      const answer = await hop(url, call, options, signal);
      const target = [301, 302, 303, 307, 308].includes(answer.status) ? answer.headers.location : undefined;
      if (!target || !URL.canParse(target, url)) return { durationMs: elapsed(), ...answer };
      if (redirects === MAX_REDIRECTS) throw new CallError('TOO_MANY_REDIRECTS');
      const next = checkUrl(new URL(target, url), options.devHosts);
      const headers = { ...call.headers };
      // Keys go only to the server they were meant for, and never from https down to http.
      if (next.host !== url.host || (url.protocol === 'https:' && next.protocol === 'http:')) {
        for (const name of Object.keys(headers)) if (/^(authorization|cookie)$/i.test(name)) delete headers[name];
      }
      // 307 and 308 repeat the request, the older codes turn it into GET, as browsers do.
      const keepsMethod = answer.status === 307 || answer.status === 308;
      if (!keepsMethod) for (const name of Object.keys(headers)) if (/^content-/i.test(name)) delete headers[name];
      call = { url: next.href, method: keepsMethod ? call.method : 'GET', headers, body: keepsMethod ? call.body : '' };
      url = next;
    }
  } catch (error) {
    return { durationMs: elapsed(), headers: {}, body: '', problem: problemOf(error) };
  }
}
