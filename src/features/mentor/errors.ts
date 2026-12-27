import type { Messages } from '@/lib/i18n';

type ErrorId = keyof Messages['mentor']['lessons']['errors'];
type HttpStatus = keyof Messages['mentor']['lessons']['http'];

export type FoundError = { id: ErrorId; name?: string } | { status: HttpStatus };

/** Texts that programs print, from the most exact to the most general. The first group that matched is the name. */
const SIGNS: [ErrorId, RegExp][] = [
  // Telegram
  ['botTwice', /terminated by other getUpdates|Conflict.{0,60}(?:getUpdates|webhook)/i],
  ['botToken', /(?:telegram|bot|token).{0,200}\b401\b|\b401\b.{0,60}Unauthorized.{0,200}(?:telegram|bot)|Token is invalid/is],
  // Python
  ['name', /NameError: name '([^']{1,60})' is not defined/],
  ['indent', /IndentationError|TabError|expected an indented block|unexpected indent/],
  ['none', /'NoneType' object/],
  ['mixed', /can only concatenate str|must be str, not int|unsupported operand type/],
  ['number', /invalid literal for int\(\)|could not convert string to float/],
  ['index', /IndexError|index out of range/],
  ['attribute', /AttributeError: .{0,120}has no attribute '([^']{1,60})'/],
  ['module', /(?:ModuleNotFoundError|ImportError).{0,40}'([^']{1,60})'|No module named '?([\w.]{1,60})/],
  ['zero', /ZeroDivisionError|division by zero/],
  // Git
  ['gitRepo', /not a git repository/],
  ['gitRejected', /failed to push some refs|\(fetch first\)|\(non-fast-forward\)/],
  ['gitConflict', /CONFLICT \(|merge conflict|Merge conflict|<<<<<<< /],
  // Databases
  ['noTable', /no such table: ?"?([\w.]{1,60})|relation "([\w.]{1,60})" does not exist/],
  ['sqlSyntax', /near "[^"]{0,60}": syntax error|error in your SQL syntax|syntax error at or near|unrecognized token: /],
  // JSON, before the general syntax errors
  ['badJson', /is not valid JSON|end of JSON input|JSONDecodeError|Expecting value|in JSON at position/],
  ['pySyntax', /SyntaxError: (?:invalid syntax|'.' was never closed|unterminated|EOL while|unexpected EOF|expected '|Missing parentheses|cannot assign|unmatched|invalid character|f-string)|SyntaxError: .{0,80}Perhaps you forgot/],
  // JavaScript
  ['nodeModule', /Cannot find (?:module|package) '([^']{1,80})'/],
  ['modules', /require is not defined|Cannot use import statement outside a module|exports is not defined/],
  ['file', /(?:FileNotFoundError|No such file or directory|ENOENT).{0,80}'([^']{1,80})'|FileNotFoundError|No such file or directory|ENOENT/],
  ['portBusy', /EADDRINUSE|[Aa]ddress already in use|WinError 10048/],
  ['refused', /ECONNREFUSED|ConnectionRefusedError|[Cc]onnection refused|ERR_CONNECTION_REFUSED/],
  ['cors', /blocked by CORS|Access-Control-Allow-Origin|\bCORS\b/],
  ['undefinedRead', /Cannot read propert(?:y|ies) (?:'([^']{1,60})' )?of (?:undefined|null)(?: \(reading '([^']{1,60})'\))?/],
  ['notFunction', /([\w$.]{1,60}) is not a function/],
  ['constant', /Assignment to constant variable/],
  ['notDefined', /([\w$]{1,60}) is not defined/],
  ['jsSyntax', /Unexpected (?:token|end of input|identifier|string|number)|missing \) after argument|Invalid or unexpected token/],
  ['network', /Failed to fetch|fetch failed|NetworkError when|ERR_NAME_NOT_RESOLVED|ERR_INTERNET|ENOTFOUND|getaddrinfo|Name or service not known/],
  ['key', /KeyError: '?([^'\n]{1,60})/],
];

/** "500 so'm" and "404 ta" are amounts, not answers of a server. */
const STATUS = /(?<![\d.,])(400|401|403|404|405|413|429|500|502|503|504)(?![\d.,]*\d)(?! ?(?:so'?m|sum|ming|mln|tiyin|dona|ta|kishi|odam|usd|px|ms|kb|mb|gb|%|\$))/i;
const STATUS_WORDS = /\b(?:http|status|error|xato|kod|javob|server|sahifa|not found|forbidden|unauthorized|bad gateway|internal)/i;

/** Phones like to type curly quotes, programs print straight ones. */
const straight = (text: string): string => text.replace(/[‘’ʻʼ`´]/g, "'").replace(/[“”«»]/g, '"');

/** Finds the first error text a beginner is likely to meet. */
export function findError(text: string): FoundError | null {
  const typed = straight(text);
  for (const [id, sign] of SIGNS) {
    const match = sign.exec(typed);
    if (match) return { id, name: match.slice(1).find(Boolean)?.trim() };
  }
  const status = STATUS.exec(typed)?.[1];
  const isShort = typed.trim().split(/\s+/).length <= 3;
  return status && (isShort || STATUS_WORDS.test(typed)) ? { status: Number(status) as HttpStatus } : null;
}

/** The line a traceback or a browser points at. */
export function findLine(text: string): number | null {
  const python = [...text.matchAll(/\bline (\d{1,6})\b/g)].at(-1)?.[1];
  const line = python ?? /\.(?:m?js|html?|ts|jsx|py):(\d{1,6})\b/.exec(text)?.[1];
  return line ? Number(line) : null;
}

/** An error code of the two payment styles: -31001, or "-5" next to the word Click. */
export function findPaymentCode(text: string): { provider: 'payme' | 'click'; code: number } | null {
  // The codes the lab knows. "31 000 so'm" is a price.
  const payme = /(?<!\d)[-−–]?(310(?:01|03|07|08|[5-9]\d)|32(?:300|400|504|600|601|700))(?!\d)(?! ?(?:so'?m|sum|tiyin))/i.exec(straight(text))?.[1];
  if (payme) return { provider: 'payme', code: -Number(payme) };
  const click = /click|prepare|complete|sign_string/i.test(text) ? /(?:^|[\s:=("'])[-−–]([1-9])(?!\d)/.exec(text)?.[1] : undefined;
  return click ? { provider: 'click', code: -Number(click) } : null;
}
