import { createServer, type IncomingMessage, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { isAllowedPort, isPublicAddress } from '@/features/lab/addresses';
import { CallError, checkUrl, sendHttp } from '@/features/lab/http';

const servers: Server[] = [];
/** A server on this computer that remembers what it was asked. */
async function listen(handler: RequestListener): Promise<{ port: number; host: string; hits: { req: IncomingMessage; body: string }[] }> {
  const hits: { req: IncomingMessage; body: string }[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      hits.push({ req, body });
      handler(req, res);
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { port, host: `localhost:${port}`, hits };
}
afterEach(() => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
});

const problemOf = (url: string, devHosts: string[] = []): string => {
  try {
    checkUrl(url, devHosts);
    return 'ok';
  } catch (error) {
    return (error as CallError).problem;
  }
};

describe('addresses', () => {
  it.each([
    '0.0.0.0', '10.1.2.3', '100.64.0.1', '100.100.100.200', '127.0.0.1', '127.8.8.8', '168.63.129.16', '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.0.0.192', '192.168.1.1',
    '198.18.0.1', '203.0.113.9', '224.0.0.1', '255.255.255.255',
    '::', '::1', '::ffff:127.0.0.1', '::ffff:8.8.8.8', '64:ff9b::a00:1', 'fc00::1', 'fd00:ec2::254', 'fe80::1', 'fe80::1%eth0', 'ff02::1', '2001:db8::1', '2001::1', '2002:7f00:1::', '3fff::1',
    '', 'localhost', '1.2.3', 'emas',
  ])('%s is closed', (address) => expect(isPublicAddress(address)).toBe(false));

  it.each(['1.1.1.1', '8.8.8.8', '172.15.0.1', '172.32.0.1', '100.128.0.1', '192.169.0.1', '2606:4700:4700::1111', '2a00:1450:4001:80b::200e'])('%s is public', (address) =>
    expect(isPublicAddress(address)).toBe(true),
  );

  it('allows web ports only', () => {
    for (const port of [80, 443, 3000, 8000, 8080, 8443]) expect(isAllowedPort(port), String(port)).toBe(true);
    for (const port of [0, 21, 22, 25, 110, 465, 1023, 2375, 3306, 3389, 5432, 5901, 6379, 9200, 11211, 27017, 65536]) expect(isAllowedPort(port), String(port)).toBe(false);
  });
});

describe('address check before a request', () => {
  it.each([
    ['http://127.0.0.1/', 'ADDRESS_BLOCKED'],
    ['http://2130706433/', 'ADDRESS_BLOCKED'],
    ['http://0x7f.0.0.1/', 'ADDRESS_BLOCKED'],
    ['http://0177.0.0.1/', 'ADDRESS_BLOCKED'],
    ['http://127.1/', 'ADDRESS_BLOCKED'],
    ['http://①②⑦.0.0.1/', 'ADDRESS_BLOCKED'],
    ['http://[::1]/', 'ADDRESS_BLOCKED'],
    ['http://[::ffff:7f00:1]/', 'ADDRESS_BLOCKED'],
    ['http://169.254.169.254/latest/meta-data/', 'ADDRESS_BLOCKED'],
    ['http://localhost:8000/', 'ADDRESS_BLOCKED'],
    ['http://metadata.google.internal/', 'ADDRESS_BLOCKED'],
    ['https://user:pass@example.com/', 'URL_INVALID'],
    ['file:///etc/passwd', 'URL_INVALID'],
    ['gopher://example.com/', 'URL_INVALID'],
    ['dokonim.uz', 'URL_INVALID'],
    ['https://example.com:6379/', 'PORT_BLOCKED'],
    ['https://example.com/payme', 'ok'],
  ])('%s: %s', (url, expected) => expect(problemOf(url)).toBe(expected));

  it('development hosts must match exactly, with the port', () => {
    expect(problemOf('http://localhost:8000/payme', ['localhost:8000'])).toBe('ok');
    expect(problemOf('http://localhost:8001/payme', ['localhost:8000'])).toBe('ADDRESS_BLOCKED');
    expect(problemOf('http://127.0.0.1:8000/', ['localhost:8000'])).toBe('ADDRESS_BLOCKED');
  });
});

describe('sending', () => {
  it('delivers the request to a development host', async () => {
    const shop = await listen((_, res) => res.setHeader('content-type', 'application/json').end('{"ok":"ha"}'));
    const outcome = await sendHttp({ url: `http://${shop.host}/payme?x=1`, headers: { authorization: 'Basic abc' }, body: 'saloʻm' }, { devHosts: [shop.host] });
    expect(outcome).toMatchObject({ status: 200, body: '{"ok":"ha"}' });
    expect(shop.hits[0]?.body).toBe('saloʻm');
    expect(shop.hits[0]?.req).toMatchObject({ method: 'POST', url: '/payme?x=1', headers: { host: shop.host, authorization: 'Basic abc' } });
  });

  it('refuses a public name that points to a private address', async () => {
    const inside = await listen((_, res) => res.end('sir'));
    for (const addresses of [['127.0.0.1'], ['93.184.215.14', '127.0.0.1'], ['::1'], ['10.0.0.5']]) {
      const outcome = await sendHttp({ url: `http://dokon.example:${inside.port}/` }, { resolve: async () => addresses });
      expect(outcome.problem).toBe('ADDRESS_BLOCKED');
    }
    expect(inside.hits).toHaveLength(0);
  });

  it('connects to the address that was checked, a second DNS answer has no effect', async () => {
    const inside = await listen((_, res) => res.end('sir'));
    let questions = 0;
    const resolve = async () => ((questions += 1) === 1 ? ['192.0.2.1'].map(() => '93.184.215.14') : ['127.0.0.1']);
    const outcome = await sendHttp({ url: `http://almashuvchi.example:${inside.port}/` }, { resolve, timeoutMs: 400 });
    expect(outcome.problem).toMatch(/TIMEOUT|CONNECT_FAILED/);
    expect(questions).toBe(1);
    expect(inside.hits).toHaveLength(0);
  });

  it('checks the target of every redirect', async () => {
    const inside = await listen((_, res) => res.end('sir'));
    for (const target of [`http://127.0.0.1:${inside.port}/`, `http://localhost:${inside.port}/`, 'http://169.254.169.254/latest/', 'file:///etc/passwd']) {
      const shop = await listen((_, res) => res.writeHead(307, { location: target }).end());
      const outcome = await sendHttp({ url: `http://${shop.host}/`, body: 'x' }, { devHosts: [shop.host] });
      expect(outcome.problem, target).toMatch(/ADDRESS_BLOCKED|URL_INVALID/);
    }
    expect(inside.hits).toHaveLength(0);
  });

  it('follows a redirect without giving the key to another server', async () => {
    const second = await listen((_, res) => res.end('ok'));
    const first = await listen((_, res) => res.writeHead(307, { location: `http://${second.host}/yangi` }).end());
    const outcome = await sendHttp({ url: `http://${first.host}/`, headers: { Authorization: 'Basic sir' }, body: 'tana' }, { devHosts: [first.host, second.host] });
    expect(outcome).toMatchObject({ status: 200, body: 'ok' });
    expect(second.hits[0]?.body).toBe('tana');
    expect(second.hits[0]?.req.headers.authorization).toBeUndefined();
  });

  it('stops endless redirects', async () => {
    const shop = await listen((_, res) => res.writeHead(302, { location: '/yana' }).end());
    const outcome = await sendHttp({ url: `http://${shop.host}/` }, { devHosts: [shop.host] });
    expect(outcome.problem).toBe('TOO_MANY_REDIRECTS');
    expect(shop.hits).toHaveLength(4);
  });

  it('limits the size and the time of an answer', async () => {
    const big = await listen((_, res) => res.end('a'.repeat(5000)));
    expect((await sendHttp({ url: `http://${big.host}/` }, { devHosts: [big.host], maxBytes: 1000 })).problem).toBe('RESPONSE_TOO_LARGE');

    const silent = await listen(() => {});
    const drip = await listen((_, res) => {
      const timer = setInterval(() => res.write('.'), 30);
      res.on('close', () => clearInterval(timer));
    });
    for (const shop of [silent, drip]) {
      const outcome = await sendHttp({ url: `http://${shop.host}/` }, { devHosts: [shop.host], timeoutMs: 250 });
      expect(outcome.problem).toBe('TIMEOUT');
      expect(outcome.durationMs).toBeLessThan(2000);
    }
  });

  it('names other problems', async () => {
    const shop = await listen((_, res) => res.end('a\u0000b'));
    expect((await sendHttp({ url: `http://${shop.host}/` }, { devHosts: [shop.host] })).body).toBe('a\uFFFDb');
    expect((await sendHttp({ url: `https://${shop.host}/` }, { devHosts: [shop.host] })).problem).toBe('TLS_FAILED');
    expect((await sendHttp({ url: 'http://localhost:1025/' }, { devHosts: ['localhost:1025'] })).problem).toBe('CONNECT_FAILED');
    expect((await sendHttp({ url: 'http://dokon.example/' }, { resolve: async () => Promise.reject(new CallError('DNS_FAILED')) })).problem).toBe('DNS_FAILED');
  });
});
