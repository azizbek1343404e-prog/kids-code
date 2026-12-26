import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ownedProject } from '@/features/projects/service';
import type { Site } from '@/generated/prisma/client';
import { sha256 } from '@/lib/crypto';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { getAllLimits, getLimit } from '@/lib/limits';
import { searchKey } from '@/lib/typography';
import { cleanPath, contentTypeOf, isImageFile, isJunk, isTextFile, type SiteFileData } from './files';
import { withoutPrivateData } from './photos';
import type { CodeInput } from './schema';
import { FILE_FACTS, startPreview, textsOf, type FileFacts } from './service';
import { dropUnused, exclusive, hashesOf, putContent } from './storage';
import { readZip, type ZipLimits } from './zip';

/** Everything that changes the files of a site. Showing and publishing them is in service.ts. */

const MB = 1024 * 1024;
const STARTER_FILES = ['index.html', 'style.css', 'script.js'];

/** A file of the next draft. `data` is there when the content may be new. */
type NewFile = FileFacts & { data?: Buffer };

const describe = ({ path, data, contentType }: SiteFileData): NewFile => ({ path, contentType, size: data.length, sha256: sha256(data), data });

export async function siteLimits(): Promise<ZipLimits> {
  const { zipMb, unpackedMb, fileMb, filesPerSite } = await getAllLimits();
  return { zipMb, unpackedMb, fileMb, files: filesPerSite };
}

const starter = (): Promise<SiteFileData[]> =>
  Promise.all(
    STARTER_FILES.map(async (path) => {
      const data = await readFile(join(process.cwd(), 'examples', 'uz', 'site', path));
      return { path, data, contentType: contentTypeOf(path, data) };
    }),
  );

/**
 * Where work continues: the draft, or else the version that was published last. After going back to an
 * older version that is the older one. A draft always has the highest number.
 */
async function workingVersion(projectId: string): Promise<{ id: string; files: FileFacts[] } | null> {
  const site = await db.site.findUnique({ where: { projectId }, select: { id: true, liveVersionId: true } });
  return (
    site &&
    db.siteVersion.findFirst({
      where: { siteId: site.id, OR: [{ publishedAt: null }, { id: site.liveVersionId ?? '' }] },
      orderBy: { number: 'desc' },
      select: { id: true, files: { select: FILE_FACTS, orderBy: { path: 'asc' } } },
    })
  );
}

async function ensureSite(userId: string, projectId: string): Promise<Site> {
  const site = await db.site.findUnique({ where: { projectId } });
  if (site) return site;
  const max = await getLimit('sitesPerUser');
  if ((await db.site.count({ where: { project: { userId } } })) >= max) throw new AppError('SITE_LIMIT', { values: { max } });
  return db.site.create({ data: { projectId } });
}

async function checkSizes(files: FileFacts[]): Promise<void> {
  const limits = await siteLimits();
  const large = files.find((file) => file.size > limits.fileMb * MB);
  if (large) throw new AppError('FILE_TOO_BIG', { values: { path: large.path, max: limits.fileMb } });
  if (files.length > limits.files) throw new AppError('ZIP_TOO_MANY', { values: { max: limits.files } });
  if (files.reduce((sum, file) => sum + file.size, 0) > limits.unpackedMb * MB) throw new AppError('SITE_TOO_BIG', { values: { max: limits.unpackedMb } });
}

/**
 * Every change makes a new draft and removes the one before it. Published versions never change,
 * that is why going back to one of them always works.
 */
function newDraft(userId: string, projectId: string, source: 'zip' | 'code', build: (current: FileFacts[]) => NewFile[]): Promise<string> {
  return exclusive(async () => {
    await ownedProject(userId, projectId);
    const current = source === 'code' ? ((await workingVersion(projectId))?.files ?? (await starter()).map(describe)) : [];
    const files = build(current);
    await checkSizes(files);
    const site = await ensureSite(userId, projectId);
    const old = await hashesOf({ version: { siteId: site.id, publishedAt: null } });
    try {
      for (const file of files) if (file.data) await putContent(file.sha256, file.data);
      return await db.$transaction(async (tx) => {
        await tx.siteVersion.deleteMany({ where: { siteId: site.id, publishedAt: null } });
        const last = await tx.siteVersion.aggregate({ where: { siteId: site.id }, _max: { number: true } });
        const version = await tx.siteVersion.create({
          data: {
            siteId: site.id,
            source,
            number: (last._max.number ?? 0) + 1,
            fileCount: files.length,
            totalBytes: files.reduce((sum, file) => sum + file.size, 0),
            files: { createMany: { data: files.map(({ path, sha256: hash, size, contentType }) => ({ path, sha256: hash, size, contentType })) } },
          },
        });
        return version.id;
      });
    } finally {
      // Removes files of the old draft, or the new ones when saving them has failed.
      await dropUnused([...old, ...files.filter((file) => file.data).map((file) => file.sha256)]);
    }
  });
}

export async function uploadZip(userId: string, projectId: string, archive: Buffer): Promise<{ files: number; skipped: string[] }> {
  const { files, skipped } = await readZip(archive, await siteLimits());
  await newDraft(userId, projectId, 'zip', () => files.map(describe));
  return { files: files.length, skipped: skipped.slice(0, 20) };
}

/** Saves what was typed in the editor. Everything else in the site stays. */
export async function saveCode(userId: string, projectId: string, { files, remove }: CodeInput): Promise<{ version: string; url: string }> {
  const changed = files.map(({ path, text }) => {
    const clean = cleanPath(path);
    if (!clean || isJunk(clean) || !isTextFile(clean)) throw new AppError('FILE_TYPE', { values: { path } });
    const data = Buffer.from(text);
    return describe({ path: clean, data, contentType: contentTypeOf(clean, data) });
  });
  const version = await newDraft(userId, projectId, 'code', (current) => {
    const all = new Map<string, NewFile>(current.map((file) => [file.path, file]));
    for (const path of remove) all.delete(path);
    for (const file of changed) all.set(file.path, file);
    if (!all.has('index.html')) throw new AppError('NO_INDEX');
    return [...all.values()];
  });
  return { version, url: await startPreview(userId, projectId, version) };
}

const PICTURE_ENDINGS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'image/x-icon': 'ico' };

/** Adds one picture, for people who have no computer to make a ZIP. Returns the name to use in the page. */
export async function addPicture(userId: string, projectId: string, name: string, raw: Buffer): Promise<{ path: string; version: string }> {
  if (!isImageFile(name)) throw new AppError('FILE_TYPE', { values: { path: name.slice(-60) } });
  const contentType = contentTypeOf(name, raw);
  const picture = describe({ path: '', contentType, data: withoutPrivateData(raw, contentType) });
  const base = searchKey(name.replace(/\.[^.]*$/, '')).replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '') || 'rasm';
  let path = '';
  const version = await newDraft(userId, projectId, 'code', (current) => {
    const taken = new Map(current.map((file) => [file.path, file.sha256]));
    for (let number = 1; ; number += 1) {
      path = `${base}${number === 1 ? '' : `-${number}`}.${PICTURE_ENDINGS[contentType]}`;
      if (taken.get(path) === picture.sha256) return current;
      if (!taken.has(path)) return [...current, { ...picture, path }];
    }
  });
  return { path, version };
}

/** `version` is empty until something has been saved for the first time. */
export type EditorFiles = { version: string; files: { path: string; text: string }[]; others: string[] };

/** What the editor shows: the current files, or the starter page when there is nothing yet. */
export async function editorFiles(projectId: string): Promise<EditorFiles> {
  const current = await workingVersion(projectId);
  if (!current) return { version: '', files: (await starter()).map(({ path, data }) => ({ path, text: data.toString('utf8') })), others: [] };
  const place = ({ path }: { path: string }): number => (path === 'index.html' ? 0 : /\.html?$/i.test(path) ? 1 : 2);
  const files = (await textsOf(current.files)).sort((a, b) => place(a) - place(b));
  const shown = new Set(files.map(({ path }) => path));
  return { version: current.id, files, others: current.files.map(({ path }) => path).filter((path) => !shown.has(path)) };
}
