import { PRODUCT } from '@/config/product';
import { exportAccount } from '@/features/account/service';
import { endpoint } from '@/lib/api';
import { limit } from '@/lib/rate-limit';
import { HOUR, localDay } from '@/lib/time';

export const GET = endpoint({ access: 'user' }, async ({ user }) => {
  await limit('export', user.id, 10, HOUR);
  return new Response(JSON.stringify(await exportAccount(user.id), null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="${PRODUCT.key}-${localDay()}.json"`,
      'cache-control': 'no-store',
    },
  });
});
