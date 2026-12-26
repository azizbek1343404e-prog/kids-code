import { codeSchema, type CodeInput } from '@/features/hosting/schema';
import { saveCode } from '@/features/hosting/drafts';
import { endpoint } from '@/lib/api';
import { limit } from '@/lib/rate-limit';
import { HOUR } from '@/lib/time';

export const POST = endpoint<'user', CodeInput, { id: string }>({ access: 'user', body: codeSchema, maxBytes: 3 * 1024 * 1024 }, async ({ user, params, body }) => {
  await limit('site-code', user.id, 200, HOUR);
  return saveCode(user.id, params.id, body);
});
