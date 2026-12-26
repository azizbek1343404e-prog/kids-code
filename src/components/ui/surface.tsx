import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from './cx';
import { Icon, type IconName } from './icon';
import { ScrollNav } from './scroll-nav';

export function Card({ children, className, as: Tag = 'section', ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' | 'li'; id?: string; 'aria-labelledby'?: string; 'data-testid'?: string }) {
  return <Tag className={cx('glass p-5 sm:p-6', className)} {...rest}>{children}</Tag>;
}

export function CardTitle({ children, id, icon }: { children: ReactNode; id?: string; icon?: IconName }) {
  return (
    <h2 id={id} className="flex items-center gap-2.5 text-lg">
      {icon && <Icon name={icon} className="size-5 text-lime" />}
      <span>{children}</span>
    </h2>
  );
}

type Tone = 'info' | 'success' | 'warning' | 'error';
const TONES: Record<Tone, { box: string; icon: IconName; ink: string }> = {
  info: { box: 'border-cyan/45 bg-cyan/8', icon: 'info', ink: 'text-cyan' },
  success: { box: 'border-green/45 bg-green/8', icon: 'check', ink: 'text-green' },
  warning: { box: 'border-amber/45 bg-amber/8', icon: 'alert', ink: 'text-amber' },
  error: { box: 'border-red/55 bg-red/8', icon: 'alert', ink: 'text-red' },
};

export function Notice({ tone = 'info', title, children, role }: { tone?: Tone; title?: string; children?: ReactNode; role?: 'alert' | 'status' }) {
  const look = TONES[tone];
  return (
    <div role={role} className={cx('flex gap-3 rounded-control border p-4', look.box)}>
      <Icon name={look.icon} className={cx('mt-0.5 size-5', look.ink)} />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-muted">{children}</div>}
      </div>
    </div>
  );
}

const PILLS = {
  neutral: 'border-line-strong text-muted',
  lime: 'border-lime/50 bg-lime/10 text-lime',
  cyan: 'border-cyan/50 bg-cyan/10 text-cyan',
  green: 'border-green/50 bg-green/10 text-green',
  amber: 'border-amber/50 bg-amber/10 text-amber',
  red: 'border-red/50 bg-red/10 text-red',
  pink: 'border-pink/50 bg-pink/10 text-pink',
} as const;
export type PillTone = keyof typeof PILLS;

export function Pill({ children, tone = 'neutral', icon }: { children: ReactNode; tone?: PillTone; icon?: IconName }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm leading-tight font-medium', PILLS[tone])}>
      {icon && <Icon name={icon} className="size-3.5" />}
      {children}
    </span>
  );
}

export function EmptyState({ icon, title, text, children }: { icon: IconName; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong px-5 py-9 text-center">
      <span className="grid size-13 place-items-center rounded-full bg-lime/12 text-lime"><Icon name={icon} className="size-6" /></span>
      <h2 className="text-lg">{title}</h2>
      {text && <p className="max-w-sm text-muted">{text}</p>}
      {children && <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse-soft rounded-control bg-glass-2', className)} />;
}

/** Shown while a page loads. The label is only for screen readers. */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-36" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
  );
}

export function PageHeader({ title, lead, back, children }: { title: string; lead?: string; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <header className="space-y-3">
      {back && (
        <Link href={back.href} className="-ml-1 inline-flex min-h-11 items-center gap-2 pr-3 text-muted hover:text-text">
          <Icon name="back" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="min-w-0 text-2xl sm:text-[1.75rem]">{title}</h1>
        {children}
      </div>
      {lead && <p className="max-w-2xl text-muted">{lead}</p>}
    </header>
  );
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.round((Math.min(value, max) / max) * 100) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2.5 overflow-hidden rounded-full bg-glass-2">
      <div className="h-full rounded-full bg-lime" style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Tabs({ items, current, label }: { items: { href: string; label: string; key: string }[]; current: string; label: string }) {
  return (
    <ScrollNav label={label} current={current}>
      <ul className="flex w-max gap-1.5 rounded-[1.1rem] border border-line bg-glass p-1.5">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.key === current ? 'page' : undefined}
              className={cx(
                'flex min-h-11 items-center rounded-control px-4 text-[0.95rem] font-medium whitespace-nowrap',
                item.key === current ? 'bg-lime text-ink' : 'text-muted hover:text-text',
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </ScrollNav>
  );
}

/** Facts as label and value, readable at 360 px. */
export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-sm text-dim">{item.label}</dt>
          <dd className="font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
