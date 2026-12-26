import { downloadVersion } from '@/features/hosting/service';
import { endpoint } from '@/lib/api';

export const GET = endpoint<'user', undefined, { id: string }>({ access: 'user' }, async ({ req, user, params }) => {
  const archive = await downloadVersion(user.id, params.id, req.nextUrl.searchParams.get('version') ?? '');
  return new Response(new Uint8Array(archive), { headers: { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="sayt.zip"', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
});
