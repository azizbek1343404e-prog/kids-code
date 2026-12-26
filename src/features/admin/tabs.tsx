import { Tabs } from '@/components/ui/surface';
import { getMessages } from '@/lib/i18n';

const PATHS = { overview: '/admin', sites: '/admin/sites', catalog: '/admin/catalog' } as const;
export type AdminTab = keyof typeof PATHS;

/** Title and sections of the admin area. Every admin page starts with it. */
export function AdminHeader({ current }: { current: AdminTab }) {
  const t = getMessages().admin;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl">{t.title}</h1>
      <Tabs label={t.tabsLabel} current={current} items={(Object.keys(PATHS) as AdminTab[]).map((key) => ({ key, href: PATHS[key], label: t.tabs[key] }))} />
    </div>
  );
}
