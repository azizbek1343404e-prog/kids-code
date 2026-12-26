import { existsSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

/** Every test comes from its own network address, so rate limits of one test never touch another. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    const part = () => Math.floor(Math.random() * 250) + 1;
    await provide({ 'x-forwarded-for': `198.${part()}.${part()}.${part()}` });
  },
});

export { expect };

export const PASSWORD = 'juda-maxfiy-77';
let counter = 0;
export const freshName = (prefix = 'bola'): string => `${prefix}${Date.now().toString(36).slice(-5)}${process.pid.toString(36).slice(-3)}${(counter += 1)}`.slice(0, 20);

/** The year in which somebody turns `age`. */
export const bornFor = (age: number): string => String(new Date().getFullYear() - age);

/** Calls our API with the cookies of the page. */
export async function api<T = Record<string, unknown>>(page: Page, path: string, data: unknown = {}, method: 'POST' | 'PATCH' | 'DELETE' = 'POST'): Promise<T> {
  const response = await page.request.fetch(path, { method, data: data as object, headers: { 'x-kc': '1', origin: new URL(page.url() === 'about:blank' ? 'http://localhost:3100' : page.url()).origin } });
  expect(response.ok(), `${method} ${path}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { data: T }).data;
}

/** Fast sign-up for tests that are about something else. */
export async function newUser(page: Page, { age = 18, nickname = freshName() }: { age?: number; nickname?: string } = {}) {
  const email = `${nickname}@example.com`;
  await api(page, '/api/auth/signup', { nickname, email, birthYear: bornFor(age), password: PASSWORD });
  return { nickname, email };
}

export async function newProject(page: Page, name = 'Kitob dokoni'): Promise<string> {
  return (await api<{ id: string }>(page, '/api/projects', { name })).id;
}

/** The newest link sent to an address. Emails of the test server are kept in a file. */
export async function linkFromMail(to: string): Promise<string> {
  let link = '';
  await expect
    .poll(() => {
      if (!existsSync('data/e2e/outbox.jsonl')) return '';
      const mails = readFileSync('data/e2e/outbox.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line) as { to: string; text: string });
      link = /https?:\/\/\S+/.exec(mails.findLast((mail) => mail.to === to)?.text ?? '')?.[0] ?? '';
      return link;
    })
    .not.toBe('');
  return link;
}

/** No WCAG A/AA problems that a program can find, and nothing wider than the screen. */
export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(' ')).join(' | ')}`), page.url()).toEqual([]);
  const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(tooWide, `${page.url()} scrolls sideways`).toBeLessThanOrEqual(0);
}
