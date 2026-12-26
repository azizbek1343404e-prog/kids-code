'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/components/ui/cx';
import { Icon, type IconName } from '@/components/ui/icon';

export type NavItem = { href: string; label: string; icon: IconName; also?: string[] };

const isCurrent = (path: string, item: NavItem): boolean => [item.href, ...(item.also ?? [])].some((href) => path === href || path.startsWith(`${href}/`));

export function BottomNav({ items, label }: { items: NavItem[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto flex max-w-lg">
        {items.map((item) => {
          const current = isCurrent(path, item);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link href={item.href} aria-current={current ? 'page' : undefined} className={cx('flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium', current ? 'text-lime' : 'text-muted')}>
                <Icon name={item.icon} className="size-6" />
                <span className="max-w-full truncate px-0.5">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav({ items, label }: { items: NavItem[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label}>
      <ul className="space-y-1">
        {items.map((item) => {
          const current = isCurrent(path, item);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={current ? 'page' : undefined} className={cx('flex min-h-12 items-center gap-3 rounded-control px-4 font-medium', current ? 'bg-lime/12 text-lime' : 'text-muted hover:bg-glass-2 hover:text-text')}>
                <Icon name={item.icon} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
