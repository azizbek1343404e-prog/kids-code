import { publishSchema } from '@/features/hosting/schema';
import { publish } from '@/features/hosting/service';
import { endpoint } from '@/lib/api';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';

export const POST = endpoint<'user', { versionId: string; slug?: string }, { id: string }>({ access: 'user', body: publishSchema }, async ({ user, params, body }) => {
  await limit('site-publish', user.id, 60, HOUR);
  return publish(user, params.id, body.versionId, body.slug);
});
