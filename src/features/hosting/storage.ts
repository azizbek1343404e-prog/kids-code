import 'server-only';
import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { env } from '@/config/env';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '@/lib/db';

/**
 * Content of user sites. Every content is stored once, under its own hash, so a name from an archive
 * can never become a path here. Names and owners are only in the database.
 */
const placeOf = (hash: string): string => join(env().DATA_DIR, 'sites', hash.slice(0, 2), hash);

const shared = globalThis as typeof globalThis & { __kcStorage?: Promise<unknown> };

/**
 * Adding and removing files happens one after another. Otherwise a file could be deleted as "unused"
 * in the moment between writing it and saving its row. This works for one running copy of the app.
 */
export function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const result = (shared.__kcStorage ?? Promise.resolve()).then(work, work);
  shared.__kcStorage = result.catch(() => undefined);
  return result;
}

/** Call inside exclusive(). */
export async function putContent(hash: string, data: Buffer): Promise<void> {
  const place = placeOf(hash);
  if (await access(place).then(() => true, () => false)) return;
  await mkdir(dirname(place), { recursive: true });
  // Written under another name first, so a crash never leaves half a file under a valid hash.
  const temporary = `${place}.${randomUUID()}`;
  await writeFile(temporary, data);
  await rename(temporary, place);
}

export const readContent = (hash: string): Promise<Buffer> => readFile(placeOf(hash));

/** Call inside exclusive(). Deletes those of these contents that no site uses any more. */
export async function dropUnused(all: string[]): Promise<void> {
  const unique = [...new Set(all)];
  for (let start = 0; start < unique.length; start += 500) {
    const hashes = unique.slice(start, start + 500);
    const used = await db.siteFile.findMany({ where: { sha256: { in: hashes } }, distinct: ['sha256'], select: { sha256: true } });
    const keep = new Set(used.map((file) => file.sha256));
    await Promise.all(hashes.filter((hash) => !keep.has(hash)).map((hash) => rm(placeOf(hash), { force: true })));
  }
}

export async function hashesOf(where: Prisma.SiteFileWhereInput): Promise<string[]> {
  return (await db.siteFile.findMany({ where, distinct: ['sha256'], select: { sha256: true } })).map((file) => file.sha256);
}

/** Runs a change that removes rows of these files, then cleans the disk. */
export function removingFiles<T>(where: Prisma.SiteFileWhereInput, change: () => Promise<T>): Promise<T> {
  return exclusive(async () => {
    const hashes = await hashesOf(where);
    const result = await change();
    await dropUnused(hashes);
    return result;
  });
}
