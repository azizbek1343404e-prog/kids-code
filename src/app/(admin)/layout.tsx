import type { ReactNode } from 'react';
import { MemberShell } from '@/components/app/shell';
import { requireAdmin } from '@/lib/auth';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <MemberShell isAdmin>{children}</MemberShell>;
}
