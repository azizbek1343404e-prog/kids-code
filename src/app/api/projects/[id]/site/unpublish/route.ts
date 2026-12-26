import { unpublish } from '@/features/hosting/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint<'user', undefined, { id: string }>({ access: 'user' }, ({ user, params }) => unpublish(user.id, params.id));
