import { mentorSchema } from '@/features/mentor/schema';
import { askMentor, clearHistory } from '@/features/mentor/service';
import { endpoint } from '@/lib/api';

export const POST = endpoint({ access: 'user', body: mentorSchema }, ({ user, body }) => askMentor(user, body));

export const DELETE = endpoint({ access: 'user' }, async ({ user }) => {
  await clearHistory(user.id);
});
