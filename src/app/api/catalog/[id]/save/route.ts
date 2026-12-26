import { saveItem, unsaveItem } from '@/features/catalog/service';
import { endpoint } from '@/lib/api';

type Params = { id: string };

export const POST = endpoint<'user', undefined, Params>({ access: 'user' }, ({ user, params }) => saveItem(user.id, params.id));
export const DELETE = endpoint<'user', undefined, Params>({ access: 'user' }, ({ user, params }) => unsaveItem(user.id, params.id));
