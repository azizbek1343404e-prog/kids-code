import { catalogSchema } from '@/features/catalog/schema';
import { createItem } from '@/features/catalog/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'admin', body: catalogSchema }, ({ user, body }) => createItem(user.id, body));
