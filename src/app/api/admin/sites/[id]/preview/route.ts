import { adminPreview } from '@/features/hosting/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint<'admin', undefined, { id: string }>({ access: 'admin' }, async ({ params }) => ({ url: await adminPreview(params.id) }));
