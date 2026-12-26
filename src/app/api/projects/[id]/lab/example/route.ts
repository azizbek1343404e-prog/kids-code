import { exampleCode, EXAMPLES, isKind, isLanguage } from '@/features/lab/examples';
import { requireLab } from '@/features/lab/service';
import { ownedProject } from '@/features/projects/service';
import { endpoint } from '@/lib/api';
import { AppError } from '@/lib/errors';

/** The example as a file, with the project's own keys inside. */
export const GET = endpoint<'user', undefined, { id: string }>({ access: 'user' }, async ({ req, user, params }) => {
  await ownedProject(user.id, params.id);
  const language = req.nextUrl.searchParams.get('lang');
  const kind = req.nextUrl.searchParams.get('kind');
  if (!isLanguage(language) || !isKind(kind)) throw new AppError('NOT_FOUND');
  const code = await exampleCode(language, kind, await requireLab(params.id));
  return new Response(code, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'content-disposition': `attachment; filename="${EXAMPLES[language][kind].file}"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
});
