import { describeSteps } from '@/features/lab/describe';
import { retryPayment } from '@/features/lab/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint<'anyone', undefined, { id: string }>({ access: 'anyone' }, async ({ params, address }) => {
  const { steps, ...result } = await retryPayment(params.id, address);
  return { ...result, steps: describeSteps(result.provider, steps) };
});
