import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env } from '@/config/env';
import { makeTestOrders, runCheck } from '@/features/lab/check';
import { runCheckout, type Payment } from '@/features/lab/checkout';
import { exampleCode, EXAMPLES, type ExampleKind, type ExampleLanguage } from '@/features/lab/examples';
import { sendHttp } from '@/features/lab/http';
import { parseClickLink, parsePaymeLink } from '@/features/lab/links';
import { TEST_ORDER_AMOUNT } from '@/features/lab/sample-shop';
import type { Transport } from '@/features/lab/types';
import { testAccount, type Json } from '../helpers/shop';

/** Starts the code exactly as a user copies it and sends it the same requests the lab would. */

const keys = testAccount();
const folder = mkdtempSync(path.join(tmpdir(), 'kc-examples-'));
const programs: ChildProcess[] = [];
const COMMANDS: Record<ExampleLanguage, string> = { python: process.platform === 'win32' ? 'python' : 'python3', node: process.execPath };

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Saves the code to a file, runs it and waits until it answers. */
async function start(language: ExampleLanguage, kind: ExampleKind, change: (code: string) => string = (code) => code): Promise<{ port: number; dataFile: string }> {
  const port = await freePort();
  const file = path.join(folder, `${port}-${EXAMPLES[language][kind].file}`);
  const dataFile = path.join(folder, `${port}.json`);
  writeFileSync(file, change(await exampleCode(language, kind, keys)));
  let output = '';
  const program = spawn(COMMANDS[language], [file], { env: { ...process.env, PORT: String(port), DATA_FILE: dataFile, PYTHONDONTWRITEBYTECODE: '1' }, cwd: folder });
  program.stdout.on('data', (chunk) => (output += chunk));
  program.stderr.on('data', (chunk) => (output += chunk));
  programs.push(program);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (program.exitCode !== null) break;
    if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) return { port, dataFile };
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${language}/${kind} did not start:\n${output}`);
}

const accountAt = (port: number) => ({ ...keys, paymeUrl: `http://localhost:${port}/payme`, clickPrepareUrl: `http://localhost:${port}/click/prepare`, clickCompleteUrl: `http://localhost:${port}/click/complete` });
const transportTo = (port: number): Transport => (call) => sendHttp({ url: call.url, headers: call.headers, body: call.body }, { devHosts: [`localhost:${port}`] });

async function expectFullCheck(port: number): Promise<void> {
  for (const provider of ['payme', 'click'] as const) {
    const results = await runCheck({ provider, account: accountAt(port), orders: makeTestOrders(), amount: TEST_ORDER_AMOUNT, send: transportTo(port) });
    expect(results.filter((item) => item.status !== 'pass')).toEqual([]);
  }
}

const unescape = (text: string): string => text.replace(/&#(x?)([0-9a-f]+);|&amp;/gi, (whole, hex: string, code: string) => (code ? String.fromCharCode(Number.parseInt(code, hex ? 16 : 10)) : '&'));

/** Pays through a link the shop has made, as the checkout page does. */
async function payLink(port: number, link: string): Promise<string> {
  const url = new URL(link);
  const provider = url.pathname.startsWith('/pay/payme/') ? 'payme' : 'click';
  const parsed = provider === 'payme' ? parsePaymeLink(url.pathname.replace('/pay/payme/', '')) : parseClickLink(url.search.slice(1));
  if ('problem' in parsed) throw new Error(`bad link: ${parsed.problem}`);
  expect(parsed.link.shop).toBe(provider === 'payme' ? keys.merchantId : String(keys.clickServiceId));
  const payment: Payment = {
    provider, orderId: Object.values(parsed.link.account)[0] ?? '', amount: parsed.link.amount, card: 'success', status: 'new', externalId: String(Date.now()), docId: '1',
    merchantTxn: '', state: 0, reason: null, createdTime: null, performedTime: null, cancelledTime: null,
  };
  const { payment: after, steps } = await runCheckout({ account: accountAt(port), payment, send: transportTo(port) });
  expect(steps.every((step) => step.got === null), JSON.stringify(steps)).toBe(true);
  expect(after.status).toBe('paid');
  return parsed.link.returnUrl;
}

afterAll(() => {
  for (const program of programs) program.kill('SIGKILL');
  rmSync(folder, { recursive: true, force: true });
});

const LANGUAGES = ['python', 'node'] as const;

describe('text of the examples', () => {
  it.each(LANGUAGES)('%s: the payment part is the same in the site and in the bot', async (language) => {
    const part = async (kind: ExampleKind) => /TO'LOV\n([\s\S]+)<<< TO'LOV/.exec((await exampleCode(language, kind, keys)).split('>>> ')[1] ?? '')?.[1];
    expect(await part('site')).toBeTruthy();
    expect(await part('bot')).toBe(await part('site'));
  });

  it.each(LANGUAGES)('%s: every placeholder is filled in', async (language) => {
    for (const kind of ['site', 'bot'] as const) {
      const code = await exampleCode(language, kind, keys);
      expect(code.match(/__[A-Z][A-Z_]+__/g)).toBeNull();
      for (const value of [env().APP_URL, keys.merchantId, keys.paymeKey, keys.clickSecret]) expect(code).toContain(value);
    }
  });
});

describe.each(LANGUAGES)('website in %s', (language) => {
  let port = 0;
  let dataFile = '';
  beforeAll(async () => {
    ({ port, dataFile } = await start(language, 'site'));
  });

  it('passes the full check', () => expectFullCheck(port));

  it('sells: product, order, payment, paid', async () => {
    const site = `http://localhost:${port}`;
    expect(await (await fetch(site)).text()).toContain('Sotib olish');
    for (const index of [0, 1]) {
      const bought = await fetch(`${site}/buy`, { method: 'POST', body: new URLSearchParams({ product: String(index) }), redirect: 'manual' });
      expect(bought.status).toBe(303);
      const orderUrl = site + bought.headers.get('location');
      const page = await (await fetch(orderUrl)).text();
      const links = [...page.matchAll(/class="button" href="([^"]+)"/g)].map((match) => unescape(match[1] ?? ''));
      expect(links).toHaveLength(2);
      expect(await payLink(port, links[index] ?? '')).toBe(orderUrl);
      const after = await (await fetch(orderUrl)).text();
      expect(after).toContain("To'landi");
      expect(after).not.toContain('class="button"');
    }
    expect((await fetch(`${site}/buy`, { method: 'POST', body: 'product=99' })).status).toBe(404);
    expect((await fetch(`${site}/order/yoq`)).status).toBe(404);
  });

  it('remembers orders in its file', () => {
    const saved = JSON.parse(readFileSync(dataFile, 'utf8')) as Json;
    expect(Object.values(saved.orders).filter((order: Json) => order.status === 'paid').length).toBeGreaterThan(2);
  });
});

describe.each(LANGUAGES)('Telegram bot in %s', (language) => {
  let telegram: Server;
  const updates: Json[] = [];
  const sent: { method: string; params: Json }[] = [];

  beforeAll(async () => {
    telegram = createServer(async (req, res) => {
      const parts: Buffer[] = [];
      for await (const part of req) parts.push(part as Buffer);
      const method = (req.url ?? '').split('/').at(-1) ?? '';
      const params = JSON.parse(Buffer.concat(parts).toString() || '{}') as Json;
      let result: unknown = true;
      if (method === 'getMe') result = { username: 'sinov_bot' };
      else if (method === 'getUpdates') {
        await new Promise((resolve) => setTimeout(resolve, 30));
        result = updates.filter((update) => update.update_id >= params.offset);
      } else sent.push({ method, params });
      res.setHeader('content-type', 'application/json').end(JSON.stringify({ ok: true, result }));
    });
    await new Promise<void>((resolve) => telegram.listen(0, '127.0.0.1', resolve));
  });
  afterAll(() => {
    telegram.closeAllConnections();
    telegram.close();
  });

  it('shows products, sends payment links and says when the money came', async () => {
    const token = '123:sinov';
    const { port } = await start(language, 'bot', (code) =>
      code
        .replace(/BOT_TOKEN = (""|'')/, `BOT_TOKEN = '${token}'`)
        .replace(/TELEGRAM_API = ["']https:\/\/api\.telegram\.org["']/, `TELEGRAM_API = 'http://127.0.0.1:${(telegram.address() as AddressInfo).port}'`),
    );
    const waitFor = async (method: string, test: (params: Json) => boolean): Promise<Json> => {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const found = sent.find((item) => item.method === method && test(item.params));
        if (found) return found.params;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`the bot did not send ${method}: ${JSON.stringify(sent)}`);
    };

    updates.push({ update_id: 1, message: { chat: { id: 55 }, text: '/start' } });
    const menu = await waitFor('sendMessage', (params) => params.reply_markup);
    const button = menu.reply_markup.inline_keyboard[1][0];
    expect(menu.chat_id).toBe(55);

    updates.push({ update_id: 2, callback_query: { id: 'q1', data: button.callback_data, message: { chat: { id: 55 } } } });
    await waitFor('answerCallbackQuery', (params) => params.callback_query_id === 'q1');
    // The test platform has no https address, so the links come as text.
    const offer = await waitFor('sendMessage', (params) => params.text.includes('/pay/payme/'));
    const links = offer.text.split('\n').filter((line: string) => line.startsWith('http'));
    expect(links).toHaveLength(2);

    expect(await payLink(port, links[language === 'python' ? 0 : 1])).toBe('https://t.me/sinov_bot');
    expect(await waitFor('sendMessage', (params) => params.text.includes("To'lov qabul qilindi"))).toMatchObject({ chat_id: 55 });
    await expectFullCheck(port);
    expect(sent.filter((item) => item.params.text?.includes("To'lov qabul qilindi"))).toHaveLength(1);
  });
});
