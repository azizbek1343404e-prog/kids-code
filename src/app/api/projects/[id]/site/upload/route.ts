import { uploadZip } from '@/features/hosting/drafts';
import { endpoint, readUpload } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { getLimit } from '@/lib/limits';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';

/** The body is the ZIP file itself, not a form. */
export const POST = endpoint<'user', undefined, { id: string }>({ access: 'user' }, async ({ req, user, params }) => {
  await limit('site-upload', user.id, 30, HOUR);
  const max = await getLimit('zipMb');
  return uploadZip(user.id, params.id, await readUpload(req, max * 1024 * 1024, new AppError('ZIP_TOO_BIG', { values: { max } })));
});
