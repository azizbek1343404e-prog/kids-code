import { candidates } from './resolve';

export type Warning = 'password' | 'card' | 'secret' | 'phone';
export type Findings = {
  /** Links to files that do not exist. `similar` differs only in capital letters. */
  missing: { page: string; link: string; similar?: string }[];
  warnings: Warning[];
};

const MAX_MISSING = 8;

/** Signs of a page that asks people for secrets, or of a page that gives its own secrets away. */
const SIGNS: Record<Warning, RegExp> = {
  password: /<input\b[^>]{0,400}\btype\s*=\s*["']?password/i,
  card: /autocomplete\s*=\s*["']?cc-|\bcvv2?\b|\bcvc\b|card[\s_-]?number|karta(?:ngiz|ng)?\s?raqam|номер\s?карт|sms[\s-]?kod/i,
  // Keys of Telegram bots, Anthropic, OpenAI, Google, GitHub and AWS.
  secret: /\b\d{8,10}:[\w-]{35}\b|\bsk-[\w-]{20}|\bAIza[\w-]{35}\b|\bgh[pousr]_\w{36}\b|\bAKIA[A-Z0-9]{16}\b/,
  phone: /(?:\+|\b)998[\s().-]{0,3}\d{2}[\s().-]{0,3}\d{3}[\s().-]{0,3}\d{2}[\s().-]{0,3}\d{2}\b/,
};

/** Removes every part between two marks in one pass, so a strange file cannot keep the server busy. */
function without(text: string, open: string, close: string, keepUntil = ''): string {
  const lower = text.toLowerCase();
  let result = '';
  let position = 0;
  for (;;) {
    const start = lower.indexOf(open, position);
    if (start === -1) return result + text.slice(position);
    const kept = keepUntil ? lower.indexOf(keepUntil, start) + keepUntil.length : start;
    const end = lower.indexOf(close, Math.max(kept, start + open.length));
    result += `${text.slice(position, Math.max(kept, start))} `;
    if (end === -1 || (keepUntil && kept < keepUntil.length)) return result;
    position = end + close.length;
  }
}

/** Addresses of other files that a page or a style sheet uses. */
function linksIn(path: string, text: string): string[] {
  const isPage = /\.html?$/i.test(path);
  if (!isPage && !/\.css$/i.test(path)) return [];
  const code = without(isPage ? without(without(text, '<!--', '-->'), '<script', '</script>', '>') : text, '/*', '*/');
  const attributes = isPage ? [...code.matchAll(/\s(?:src|href)\s?=\s?(?:"([^"]{0,500})"|'([^']{0,500})')/gi)] : [];
  const styles = [...code.matchAll(/url\(\s?["']?([^"')]{1,500})["']?\s?\)/gi)];
  return [...attributes, ...styles].map((match) => (match[1] ?? match[2] ?? '').trim());
}

const isOwnFile = (link: string): boolean => link !== '' && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\?)/i.test(link) && !/[{}<>$]/.test(link);

/** Reads a site the way a careful friend would, before it goes online. */
export function inspect(texts: { path: string; text: string }[], paths: string[]): Findings {
  const all = new Set(paths);
  const lower = new Map(paths.map((path) => [path.toLowerCase(), path]));
  const missing = new Map<string, Findings['missing'][number]>();
  for (const { path, text } of texts) {
    const page = new URL(path.split('/').map(encodeURIComponent).join('/'), 'http://site.invalid/');
    for (const link of new Set(linksIn(path, text).filter(isOwnFile))) {
      if (missing.size >= MAX_MISSING) break;
      if (!URL.canParse(link, page)) continue;
      const options = candidates(new URL(link, page).pathname);
      if (options.some((option) => all.has(option))) continue;
      missing.set(link, { page: path, link, similar: options.map((option) => lower.get(option.toLowerCase())).find(Boolean) });
    }
  }
  return {
    missing: [...missing.values()],
    warnings: (Object.keys(SIGNS) as Warning[]).filter((name) => texts.some(({ text }) => SIGNS[name].test(text))),
  };
}
