import type { ReactNode } from 'react';
import { AdaptiveShell } from '@/components/app/shell';

/** Pages for everybody: guests see the public frame, members keep their menu. */
export default function OpenLayout({ children }: { children: ReactNode }) {
  return <AdaptiveShell>{children}</AdaptiveShell>;
}
