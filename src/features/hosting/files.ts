import { isUtf8 } from 'node:buffer';
import { AppError } from '@/lib/errors';

/**
 * Rules for one file of a user site. File names are only ever looked up in the database,
 * they never become paths on our disk.
 */
export type SiteFileData = { path: string; data: Buffer; contentType: string };

const TEXT_TYPES: Record<string, string> = {
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  map: 'application/json',
  webmanifest: 'application/manifest+json',
  txt: 'text/plain',
  md: 'text/plain',
  xml: 'application/xml',
  svg: 'image/svg+xml',
};
const IMAGES = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico']);
const FONTS = new Set(['woff', 'woff2', 'ttf', 'otf']);

const at = (data: Buffer, offset: number, text: string): boolean => data.toString('latin1', offset, offset + text.length) === text;

/** The first bytes tell what a file really is, whatever its name says. */
const SIGNATURES: [type: string, matches: (data: Buffer) => boolean][] = [
  ['image/png', (data) => at(data, 0, '\x89PNG\r\n\x1a\n')],
  ['image/jpeg', (data) => at(data, 0, '\xff\xd8\xff')],
  ['image/gif', (data) => at(data, 0, 'GIF87a') || at(data, 0, 'GIF89a')],
  ['image/webp', (data) => at(data, 0, 'RIFF') && at(data, 8, 'WEBP')],
  ['image/avif', (data) => at(data, 4, 'ftyp') && /avif|avis/.test(data.toString('latin1', 8, 48))],
  ['image/x-icon', (data) => at(data, 0, '\0\0\x01\0')],
  ['font/woff', (data) => at(data, 0, 'wOFF')],
  ['font/woff2', (data) => at(data, 0, 'wOF2')],
  ['font/ttf', (data) => at(data, 0, '\0\x01\0\0') || at(data, 0, 'true')],
  ['font/otf', (data) => at(data, 0, 'OTTO')],
];

export const MAX_PATH = 200;

export function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export const isTextFile = (path: string): boolean => extensionOf(path) in TEXT_TYPES;
export const isImageFile = (path: string): boolean => IMAGES.has(extensionOf(path));
export const isAllowedType = (path: string): boolean => isTextFile(path) || isImageFile(path) || FONTS.has(extensionOf(path));

/** The name of a file inside a site, or null when it tries to leave the site or cannot be an address. */
export function cleanPath(raw: string): string | null {
  const path = raw.normalize('NFC').replace(/^(\.\/)+/, '');
  if (path.length === 0 || path.length > MAX_PATH || /^[a-z]:/i.test(path)) return null;
  if ([...path].some((char) => char < ' ' || char === '\x7f' || char === '\\')) return null;
  return path.split('/').some((part) => part === '' || part === '.' || part === '..') ? null : path;
}

const JUNK = new Set(['__macosx', 'node_modules', 'thumbs.db', 'desktop.ini']);

/** Files that computers add by themselves, and folders that never belong to a site. */
export const isJunk = (path: string): boolean => path.split('/').some((part) => part.startsWith('.') || JUNK.has(part.toLowerCase()));

/** The type the browser gets. A name that does not fit the content is refused. */
export function contentTypeOf(path: string, data: Buffer): string {
  const extension = extensionOf(path);
  const text = TEXT_TYPES[extension];
  if (text) {
    if (data.includes(0)) throw new AppError('FILE_CONTENT', { values: { path } });
    // Beginners often forget <meta charset>. Old encodings keep their own declaration.
    return isUtf8(data) ? `${text}; charset=utf-8` : text;
  }
  const group = IMAGES.has(extension) ? 'image/' : FONTS.has(extension) ? 'font/' : null;
  if (!group) throw new AppError('FILE_TYPE', { values: { path } });
  // A JPEG called photo.png is common and harmless: it is sent as what it is.
  const type = SIGNATURES.find(([name, matches]) => name.startsWith(group) && matches(data))?.[0];
  if (!type) throw new AppError('FILE_CONTENT', { values: { path } });
  return type;
}
