import 'server-only';
import { isUtf8 } from 'node:buffer';
import { randomBytes } from 'node:crypto';
import { env, isHttps } from '@/config/env';
import { requirePublicFeatures } from '@/features/consent/service';
import { ownedProject } from '@/features/projects/service';
import { Prisma } from '@/generated/prisma/client';
import { audit } from '@/lib/audit';
import { sha256 } from '@/lib/crypto';
import { db } from '@/lib/db';
import { AppError, fieldError } from '@/lib/errors';
import { getLimit } from '@/lib/limits';
import { HOUR } from '@/lib/time';
import { isTextFile } from './files';
import { inspect, type Findings } from './inspect';
import { MAX_CODE_LENGTH, type SiteStatusInput } from './schema';
import { slugProblem } from './slug';
import { readContent, removingFiles } from './storage';
import { packZip } from './zip-write';

/** Showing, publishing and closing sites. Files are changed in drafts.ts. */

const PREVIEW_TIME = HOUR;
/** More text files than this are neither checked nor opened in the editor. */
const MAX_TEXTS = 80;

type Person = { id: string; birthYear: number };
export type FileFacts = { path: string; sha256: string; size: number; contentType: string };
export const FILE_FACTS = { path: true, sha256: true, size: true, contentType: true } as const;

export const siteUrl = (label: string): string => `${isHttps() ? 'https' : 'http'}://${label}.${env().SITES_HOST}`;

export async function textsOf(files: FileFacts[]): Promise<{ path: string; text: string }[]> {
  const readable = files.filter((file) => isTextFile(file.path) && file.size <= MAX_CODE_LENGTH).slice(0, MAX_TEXTS);
  const contents = await Promise.all(readable.map(async ({ path, sha256: hash }) => ({ path, data: await readContent(hash) })));
  return contents.filter(({ data }) => isUtf8(data)).map(({ path, data }) => ({ path, text: data.toString('utf8') }));
}

export async function inspectVersion(versionId: string): Promise<Findings> {
  const files = await db.siteFile.findMany({ where: { versionId }, select: FILE_FACTS });
  return inspect(await textsOf(files), files.map(({ path }) => path));
}

export async function downloadVersion(userId: string, projectId: string, versionId: string): Promise<Buffer> {
  const version = await db.siteVersion.findFirst({ where: { id: versionId, site: { project: { id: projectId, userId } } }, include: { files: { select: FILE_FACTS } } });
  if (!version) throw new AppError('NOT_FOUND');
  return packZip(await Promise.all(version.files.map(async ({ path, sha256: hash }) => ({ path, data: await readContent(hash) }))));
}

async function previewOf(where: Prisma.SiteVersionWhereInput): Promise<string> {
  const token = randomBytes(20).toString('hex');
  const { count } = await db.siteVersion.updateMany({ where, data: { previewTokenHash: sha256(token), previewExpiresAt: new Date(Date.now() + PREVIEW_TIME) } });
  if (count === 0) throw new AppError('NOT_FOUND');
  return `${siteUrl(`p-${token}`)}/`;
}

/** A secret address for one hour. Nobody can guess it, and it says nothing about the owner. */
export const startPreview = (userId: string, projectId: string, versionId: string): Promise<string> =>
  previewOf({ id: versionId, site: { project: { id: projectId, userId } } });

/** Puts a version online: the first one, a newer one, or an older one to go back to. */
export async function publish(user: Person, projectId: string, versionId: string, wantedSlug?: string): Promise<{ url: string }> {
  await ownedProject(user.id, projectId);
  await requirePublicFeatures(user);
  const version = await db.siteVersion.findFirst({ where: { id: versionId, site: { projectId } }, include: { site: true } });
  if (!version) throw new AppError('NOT_FOUND');
  const { site } = version;
  const slug = wantedSlug ?? site.slug ?? '';
  if (slug !== site.slug) {
    const problem = slugProblem(slug);
    if (problem) throw fieldError('slug', problem);
  }
  const now = new Date();
  try {
    await db.$transaction(async (tx) => {
      const { count } = await tx.site.updateMany({ where: { id: site.id, status: { not: 'taken_down' } }, data: { slug, status: 'live', liveVersionId: versionId, publishedAt: now } });
      if (count === 0) throw new AppError('SITE_TAKEN_DOWN');
      if (!version.publishedAt) await tx.siteVersion.update({ where: { id: versionId }, data: { publishedAt: now } });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw fieldError('slug', 'SLUG_TAKEN');
    throw error;
  }
  await removeOldVersions(site.id, versionId);
  await warnAdmins(site.id, versionId);
  return { url: siteUrl(slug) };
}

async function removeOldVersions(siteId: string, liveVersionId: string): Promise<void> {
  const keep = await getLimit('versionsPerSite');
  const old = await db.siteVersion.findMany({ where: { siteId, publishedAt: { not: null }, id: { not: liveVersionId } }, orderBy: { number: 'desc' }, skip: keep - 1, select: { id: true } });
  if (old.length === 0) return;
  const ids = old.map(({ id }) => id);
  await removingFiles({ versionId: { in: ids } }, () => db.siteVersion.deleteMany({ where: { id: { in: ids } } }));
}

/** A page that asks for passwords or cards may be an exercise or a trap. A person has to look at it. */
async function warnAdmins(siteId: string, versionId: string): Promise<void> {
  const { warnings } = await inspectVersion(versionId);
  const signs = warnings.filter((name) => name === 'password' || name === 'card');
  if (signs.length === 0) return;
  const known = await db.report.count({ where: { kind: 'site', targetId: siteId, reporterId: null, status: 'open', details: { startsWith: 'auto:' } } });
  if (known === 0) await db.report.create({ data: { kind: 'site', targetId: siteId, reason: 'phishing', details: `auto: ${signs.join(', ')}` } });
}

export async function unpublish(userId: string, projectId: string): Promise<void> {
  await ownedProject(userId, projectId);
  await db.site.updateMany({ where: { projectId, status: 'live' }, data: { status: 'draft' } });
}

export async function deleteSite(userId: string, projectId: string): Promise<void> {
  await ownedProject(userId, projectId);
  await removingFiles({ version: { site: { projectId } } }, () => db.site.deleteMany({ where: { projectId } }));
}

// ---------- For administrators ----------

/** After "restore" the owner publishes again: nothing goes online without the owner's own tap. */
export async function setSiteStatus(adminId: string, siteId: string, input: SiteStatusInput): Promise<void> {
  const takeDown = input.action === 'take_down';
  const { count } = await db.site.updateMany({
    where: { id: siteId, status: takeDown ? { not: 'taken_down' } : 'taken_down' },
    data: takeDown ? { status: 'taken_down', takedownReason: input.reason } : { status: 'draft', takedownReason: '' },
  });
  if (count === 0) throw new AppError('NOT_FOUND');
  await audit(adminId, `site.${input.action}`, { type: 'site', id: siteId }, takeDown ? { reason: input.reason } : {});
}

/** Lets an administrator look at a site that visitors cannot open any more. Drafts stay private. */
export async function adminPreview(siteId: string): Promise<string> {
  const site = await db.site.findUnique({ where: { id: siteId }, select: { liveVersionId: true } });
  if (!site?.liveVersionId) throw new AppError('NOT_FOUND');
  return previewOf({ id: site.liveVersionId, siteId });
}
