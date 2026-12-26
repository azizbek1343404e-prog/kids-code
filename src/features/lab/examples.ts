import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '@/config/env';
import type { LabAccount } from '@/generated/prisma/client';
import { DEFAULT_LOCALE } from '@/lib/i18n';

/** Ready programs in examples/<locale>. They run as they are; only the keys are filled in. */
export const EXAMPLES = {
  python: { site: { file: 'dokon.py', run: 'python dokon.py' }, bot: { file: 'bot.py', run: 'python bot.py' } },
  node: { site: { file: 'dokon.mjs', run: 'node dokon.mjs' }, bot: { file: 'bot.mjs', run: 'node bot.mjs' } },
} as const;

export type ExampleLanguage = keyof typeof EXAMPLES;
export type ExampleKind = keyof (typeof EXAMPLES)['python'];

/** Port the examples listen on. */
export const EXAMPLE_PORT = 8000;

export const isLanguage = (value: unknown): value is ExampleLanguage => value === 'python' || value === 'node';
export const isKind = (value: unknown): value is ExampleKind => value === 'site' || value === 'bot';

type Keys = Pick<LabAccount, 'merchantId' | 'paymeKey' | 'accountField' | 'clickServiceId' | 'clickMerchantId' | 'clickSecret'>;

export async function exampleCode(language: ExampleLanguage, kind: ExampleKind, lab: Keys): Promise<string> {
  const source = await readFile(path.join(process.cwd(), 'examples', DEFAULT_LOCALE, language, EXAMPLES[language][kind].file), 'utf8');
  const values: Record<string, string> = {
    LAB_URL: env().APP_URL,
    MERCHANT_ID: lab.merchantId,
    PAYME_KEY: lab.paymeKey,
    ACCOUNT_FIELD: lab.accountField,
    CLICK_SERVICE_ID: String(lab.clickServiceId),
    CLICK_MERCHANT_ID: String(lab.clickMerchantId),
    CLICK_SECRET: lab.clickSecret,
  };
  return source.replace(/__([A-Z_]+?)__/g, (whole, name: string) => values[name] ?? whole);
}
