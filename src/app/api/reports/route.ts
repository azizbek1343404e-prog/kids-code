import { reportSchema } from '@/features/reports/schema';
import { createReport } from '@/features/reports/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'anyone', body: reportSchema }, ({ user, body, address }) => createReport(body, user?.id ?? null, address));
