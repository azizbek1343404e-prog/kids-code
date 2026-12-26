import { addPicture } from '@/features/hosting/drafts';
import { endpoint, readUpload } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { getLimit } from '@/lib/limits';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';

/** The body is the picture itself, its name is in ?name=. */
export const POST = endpoint<'user', undefined, { id: string }>({ access: 'user' }, async ({ req, user, params }) => {
  await limit('site-picture', user.id, 60, HOUR);
  const name = (req.nextUrl.searchParams.get('name') ?? '').slice(-120);
  const max = await getLimit('fileMb');
  return addPicture(user.id, params.id, name, await readUpload(req, max * 1024 * 1024, new AppError('FILE_TOO_BIG', { values: { path: name, max } })));
});
