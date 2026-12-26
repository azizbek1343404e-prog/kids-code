import { siteStatusSchema, type SiteStatusInput } from '@/features/hosting/schema';
import { setSiteStatus } from '@/features/hosting/service';
import { endpoint } from '@/lib/api';

export const PATCH = endpoint<'admin', SiteStatusInput, { id: string }>({ access: 'admin', body: siteStatusSchema }, ({ user, params, body }) => setSiteStatus(user.id, params.id, body));
