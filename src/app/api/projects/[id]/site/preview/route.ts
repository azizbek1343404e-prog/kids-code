import { versionSchema } from '@/features/hosting/schema';
import { startPreview } from '@/features/hosting/service';
import { endpoint } from '@/lib/api';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';

export const POST = endpoint<'user', { versionId: string }, { id: string }>({ access: 'user', body: versionSchema }, async ({ user, params, body }) => {
  await limit('site-preview', user.id, 200, HOUR);
  return { url: await startPreview(user.id, params.id, body.versionId) };
});
