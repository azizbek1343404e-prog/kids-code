import { z } from 'zod';
import { decideConsent } from '@/features/consent/service';
import { endpoint } from '@/lib/api';

const body = z.object({ decision: z.enum(['grant', 'decline', 'withdraw']) });

/** Used by a parent who has no account: the secret link is the permission. */
export const POST = endpoint<'anyone', z.infer<typeof body>, { token: string }>({ access: 'anyone', body }, async ({ params, body, address }) => ({
  status: await decideConsent(params.token, body.decision, address),
}));
