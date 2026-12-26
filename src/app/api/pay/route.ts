import type { z } from 'zod';
import { describeSteps } from '@/features/lab/describe';
import { paySchema } from '@/features/lab/schema';
import { pay } from '@/features/lab/service';
import { endpoint } from '@/lib/api';

/** Anyone with a payment link can pay, as in a real shop. */
export const POST = endpoint<'anyone', z.infer<typeof paySchema>>({ access: 'anyone', body: paySchema }, async ({ body, address }) => {
  const { steps, ...result } = await pay(body, address);
  return { ...result, steps: describeSteps(body.provider, steps) };
});
