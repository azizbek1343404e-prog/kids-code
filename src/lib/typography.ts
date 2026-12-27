/**
 * Locale files are written with a plain ' and " because those are on every phone keyboard.
 * Readers get the correct Uzbek letters (oʻ, gʻ), the tutuq belgisi (ʼ) and proper quotes (“ ”).
 */
export function uzbekLetters(text: string): string {
  // Text between backticks is program code and stays as it was typed.
  return text
    .split(/(`[^`]+`)/)
    .map((part, index) => (index % 2 ? part : letters(part)))
    .join('');
}

function letters(text: string): string {
  return text
    .replace(/([oOgG])'/g, '$1ʻ')
    .replace(/(\p{L})'(?=\p{L})/gu, '$1ʼ')
    .replace(/"([^"\n]*)"/g, '“$1”');
}

/** Keys whose value is program code or an address and must stay exactly as written. */
const RAW_KEYS = new Set(['code', 'href', 'id', 'raw']);

export function mapTexts<T>(value: T, change: (text: string) => string): T {
  if (typeof value === 'string') return change(value) as T;
  if (Array.isArray(value)) return value.map((item) => mapTexts(item, change)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, RAW_KEYS.has(key) ? item : mapTexts(item, change)]),
    ) as T;
  }
  return value;
}

/** Fills {name} placeholders. */
export function format(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
}

/** For searching: ignores case and every way of typing an apostrophe. */
export const searchKey = (text: string): string => text.toLowerCase().replace(/[ʻʼ‘’'`´]/g, '');
