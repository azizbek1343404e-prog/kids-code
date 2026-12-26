import { PageSkeleton } from '@/components/ui/surface';
import { getMessages } from '@/lib/i18n';

export default function Loading() {
  return <div className="mx-auto w-full max-w-md px-4 pt-16"><PageSkeleton label={getMessages().common.ui.loading} /></div>;
}
