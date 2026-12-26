const ZONE = 'Asia/Tashkent';

const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function split(date: Date): Record<string, string> {
  return Object.fromEntries(parts.formatToParts(date).map((part) => [part.type, part.value]));
}

/** 26.12.2026 */
export function formatDate(date: Date): string {
  const p = split(date);
  return `${p.day}.${p.month}.${p.year}`;
}

/** 26.12.2026, 14:05 */
export function formatDateTime(date: Date): string {
  const p = split(date);
  return `${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}`;
}

/** 14:05:09 */
export function formatClock(date: Date): string {
  const p = split(date);
  return `${p.hour}:${p.minute}:${p.second}`;
}

/** 2026-12-26 in Tashkent; daily limits reset at local midnight. */
export function localDay(date: Date = new Date()): string {
  const p = split(date);
  return `${p.year}-${p.month}-${p.day}`;
}

export const localMonth = (date: Date = new Date()): string => localDay(date).slice(0, 7);

export const localYear = (date: Date = new Date()): number => Number(localDay(date).slice(0, 4));

/** 2026-12-26 14:05:09, the form the Click style signature uses. */
export function formatSignTime(date: Date): string {
  const p = split(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
