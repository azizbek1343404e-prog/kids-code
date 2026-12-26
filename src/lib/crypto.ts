import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '@/config/env';

/** 256 random bits, safe in URLs and cookies. */
export const randomToken = (): string => randomBytes(32).toString('base64url');

/** Tokens are stored only as a hash, so a leaked database does not open accounts. */
export const sha256 = (value: string | Buffer): string => createHash('sha256').update(value).digest('hex');

/** Keyed hash for values that are easy to guess, such as network addresses. */
export const keyedHash = (value: string): string => createHmac('sha256', env().APP_SECRET).update(value).digest('hex');

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(sha256(a));
  const right = Buffer.from(sha256(b));
  return timingSafeEqual(left, right);
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/** Random letters and digits without look-alikes (0/O, 1/l/I). */
export function randomText(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}
