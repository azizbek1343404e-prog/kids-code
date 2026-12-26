import type { ReactNode } from 'react';
import { MemberShell } from '@/components/app/shell';
import { requireUser } from '@/lib/auth';

export default async function MemberLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return <MemberShell isAdmin={user.role === 'admin'}>{children}</MemberShell>;
}
