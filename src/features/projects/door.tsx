import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/icon';

/** A large link to one part of a project. */
export function Door({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <Link href={href} className="glass flex items-center gap-4 p-5 hover:border-line-strong">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-lime/12 text-lime"><Icon name={icon} className="size-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold">{title}</span>
        <span className="block text-muted">{text}</span>
      </span>
      <Icon name="arrow" className="size-5 text-lime" />
    </Link>
  );
}
