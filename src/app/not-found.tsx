import { PublicShell } from '@/components/app/shell';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/surface';
import { getMessages } from '@/lib/i18n';

export default function NotFound() {
  const { notFound } = getMessages().common;
  return (
    <PublicShell>
      <EmptyState icon="search" title={notFound.title} text={notFound.text}>
        <ButtonLink href="/">{notFound.action}</ButtonLink>
      </EmptyState>
    </PublicShell>
  );
}
