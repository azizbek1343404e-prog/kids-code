import { catalogSchema, type CatalogInput } from '@/features/catalog/schema';
import { deleteItem, updateItem } from '@/features/catalog/service';
import { endpoint } from '@/lib/api';

type Params = { id: string };

export const PATCH = endpoint<'admin', CatalogInput, Params>({ access: 'admin', body: catalogSchema }, ({ user, params, body }) => updateItem(user.id, params.id, body));
export const DELETE = endpoint<'admin', undefined, Params>({ access: 'admin' }, ({ user, params }) => deleteItem(user.id, params.id));
