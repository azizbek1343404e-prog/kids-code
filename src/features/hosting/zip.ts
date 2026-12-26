import 'server-only';
import { crc32 } from 'node:zlib';
import { fromBufferPromise, getFileNameLowLevel, type Entry, type ZipFile } from 'yauzl';
import { AppError, type ErrorCode } from '@/lib/errors';
import { cleanPath, contentTypeOf, isAllowedType, isJunk, type SiteFileData } from './files';
import { withoutPrivateData } from './photos';

export type ZipLimits = { zipMb: number; unpackedMb: number; fileMb: number; files: number };

const MB = 1024 * 1024;
/** Folders and junk count too, so that reading the list of names stays quick. */
const MAX_ENTRIES = 10_000;
const REGULAR_FILE = 0x8000;
const FOLDER = 0x4000;

const problem = (code: ErrorCode, path = '', max = 0): AppError => new AppError(code, { values: { path: path.length > 80 ? `${path.slice(0, 77)}…` : path, max } });

function nameOf(entry: Entry): string {
  // Some old Windows tools write "folder\file". The library turns that into "folder/file".
  return getFileNameLowLevel(entry.generalPurposeBitFlag, entry.fileNameRaw, entry.extraFields, false);
}

async function readEntry(zip: ZipFile, entry: Entry): Promise<Buffer> {
  // The library stops as soon as a file turns out to be larger than the archive says.
  const chunks: Buffer[] = [];
  for await (const chunk of await zip.openReadStreamPromise(entry)) chunks.push(chunk as Buffer);
  const data = Buffer.concat(chunks);
  if (crc32(data) !== entry.crc32) throw problem('ZIP_INVALID');
  return data;
}

const hasIndex = (files: SiteFileData[]): boolean => files.some(({ path }) => /^index\.html?$/i.test(path));

/** People often pack the folder instead of its content. */
function withoutOuterFolder(files: SiteFileData[]): SiteFileData[] {
  let list = files;
  while (!hasIndex(list)) {
    const first = list[0]?.path ?? '';
    const folder = first.slice(0, first.indexOf('/') + 1);
    if (!folder || !list.every(({ path }) => path.startsWith(folder))) break;
    list = list.map((file) => ({ ...file, path: file.path.slice(folder.length) }));
  }
  return list;
}

/** Phone keyboards like to write "Index.html". The start page works anyway. */
export function withIndexPage(files: SiteFileData[]): SiteFileData[] {
  if (files.some(({ path }) => path === 'index.html')) return files;
  const start = files.find(({ path }) => /^index\.html?$/i.test(path));
  if (!start) throw new AppError('NO_INDEX');
  return [...files, { ...start, path: 'index.html' }];
}

/**
 * Opens an uploaded archive in memory. Nothing is written to disk here, sizes are checked before
 * anything is unpacked, and every name is checked before it is used.
 */
export async function readZip(archive: Buffer, limits: ZipLimits): Promise<{ files: SiteFileData[]; skipped: string[] }> {
  if (archive.length > limits.zipMb * MB) throw problem('ZIP_TOO_BIG', '', limits.zipMb);
  const files = new Map<string, SiteFileData>();
  const skipped: string[] = [];
  let unpacked = 0;
  try {
    const zip = await fromBufferPromise(archive, { decodeStrings: false, validateEntrySizes: true });
    if (zip.entryCount > MAX_ENTRIES) throw problem('ZIP_TOO_MANY', '', limits.files);
    for await (const entry of zip.eachEntry()) {
      const name = nameOf(entry);
      const isFolder = name.endsWith('/');
      const path = cleanPath(isFolder ? name.slice(0, -1) : name);
      if (!path) throw problem('ZIP_PATH', name);
      const kind = (entry.externalFileAttributes >>> 16) & 0xf000;
      if (kind !== 0 && kind !== REGULAR_FILE && kind !== FOLDER) throw problem('ZIP_LINK', path);
      if (isFolder || isJunk(path)) continue;
      if (entry.isEncrypted()) throw problem('ZIP_ENCRYPTED');
      if (!isAllowedType(path)) {
        skipped.push(path);
        continue;
      }
      if (files.size >= limits.files) throw problem('ZIP_TOO_MANY', '', limits.files);
      if (entry.uncompressedSize > limits.fileMb * MB) throw problem('FILE_TOO_BIG', path, limits.fileMb);
      unpacked += entry.uncompressedSize;
      if (unpacked > limits.unpackedMb * MB) throw problem('ZIP_BOMB', '', limits.unpackedMb);
      if (files.has(path)) throw problem('ZIP_INVALID');
      const data = await readEntry(zip, entry);
      const contentType = contentTypeOf(path, data);
      files.set(path, { path, contentType, data: withoutPrivateData(data, contentType) });
    }
  } catch (error) {
    // Whatever else goes wrong inside the library means that the archive is damaged.
    throw error instanceof AppError ? error : problem('ZIP_INVALID');
  }
  return { files: withIndexPage(withoutOuterFolder([...files.values()])), skipped };
}
