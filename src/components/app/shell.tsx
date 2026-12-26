import Link from 'next/link';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { currentUser } from '@/lib/auth';
import { getMessages } from '@/lib/i18n';
import { Logo } from './logo';
import { BottomNav, SideNav, type NavItem } from './nav-links';

export function SkipLink() {
  return (
    <a href="#main" className="sr-only z-50 rounded-control bg-lime px-4 py-3 font-semibold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
      {getMessages().common.skip}
    </a>
  );
}

/** Frame for guests: logo, sign-in links, footer. */
export function PublicShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const t = getMessages().common;
  return (
    <>
      <SkipLink />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Logo href="/" />
        <div className="flex items-center gap-1">
          <Link href="/catalog" className="hidden min-h-11 items-center rounded-control px-3 font-medium text-muted hover:text-text sm:inline-flex">{t.nav.catalog}</Link>
          <ButtonLink href="/login" variant="secondary" small>{t.nav.login}</ButtonLink>
        </div>
      </header>
      <main id="main" tabIndex={-1} className={`mx-auto w-full px-4 pt-6 pb-16 outline-none ${wide ? 'max-w-6xl' : 'max-w-md'}`}>
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-6 text-muted">
          <p className="mr-auto">{t.tagline}</p>
          <Link href="/catalog" className="inline-flex min-h-11 items-center hover:text-text">{t.nav.catalog}</Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-text">{t.nav.privacy}</Link>
        </div>
      </footer>
    </>
  );
}

/** Frame for members: side bar on large screens, tab bar on phones. */
export function MemberShell({ children, isAdmin }: { children: ReactNode; isAdmin: boolean }) {
  const { nav } = getMessages().common;
  const items: NavItem[] = [
    { href: '/dashboard', label: nav.home, icon: 'home', also: ['/projects', '/server'] },
    { href: '/path', label: nav.path, icon: 'path' },
    { href: '/catalog', label: nav.catalog, icon: 'grid' },
    { href: '/mentor', label: nav.mentor, icon: 'chat' },
    { href: '/settings', label: nav.settings, icon: 'user', also: ['/portfolio'] },
  ];
  const adminItem: NavItem = { href: '/admin', label: nav.admin, icon: 'sliders' };
  return (
    <>
      <SkipLink />
      <div className="mx-auto flex w-full max-w-6xl">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-line px-4 py-5 lg:flex">
          <Logo href="/dashboard" />
          <SideNav items={isAdmin ? [...items, adminItem] : items} label={nav.label} />
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between px-4 pt-3 lg:hidden">
            <Logo href="/dashboard" />
            {isAdmin && <ButtonLink href="/admin" variant="ghost" small icon="sliders">{nav.admin}</ButtonLink>}
          </header>
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 outline-none lg:px-8 lg:pt-8 lg:pb-16">
            {children}
          </main>
        </div>
      </div>
      <BottomNav items={items} label={nav.label} />
    </>
  );
}

/** Pages that work with and without an account, such as the catalog. */
export async function AdaptiveShell({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) return <PublicShell wide><div className="mx-auto max-w-3xl">{children}</div></PublicShell>;
  return <MemberShell isAdmin={user.role === 'admin'}>{children}</MemberShell>;
}
