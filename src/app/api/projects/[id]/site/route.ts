import { deleteSite } from '@/features/hosting/service';
import { endpoint } from '@/lib/api';

export const DELETE = endpoint<'user', undefined, { id: string }>({ access: 'user' }, ({ user, params }) => deleteSite(user.id, params.id));
