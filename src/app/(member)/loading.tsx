import { PageSkeleton } from '@/components/ui/surface';
import { getMessages } from '@/lib/i18n';

export default function Loading() {
  return <PageSkeleton label={getMessages().common.ui.loading} />;
}
