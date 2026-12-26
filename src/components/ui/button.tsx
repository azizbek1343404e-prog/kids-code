import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cx } from './cx';
import { Icon, type IconName } from './icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Look = { variant?: Variant; full?: boolean; small?: boolean; icon?: IconName };

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-lime text-ink shadow-[0_0_2.25rem_-0.75rem_var(--color-lime)] hover:bg-[#d6ff73]',
  secondary: 'border border-line-strong bg-glass-2 text-text hover:border-text',
  ghost: 'text-text hover:bg-glass-2',
  danger: 'border border-red bg-red/10 text-red hover:bg-red/20',
};

export const buttonClass = ({ variant = 'primary', full, small }: Look = {}): string =>
  cx(
    'inline-flex items-center justify-center gap-2 rounded-control text-center font-semibold leading-tight transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none',
    small ? 'min-h-11 px-4 text-[0.95rem]' : 'min-h-12 px-5',
    full && 'w-full',
    VARIANTS[variant],
  );

type ButtonProps = Look & { busy?: boolean; children: ReactNode } & Omit<ComponentProps<'button'>, 'children'>;

export function Button({ variant, full, small, icon, busy, children, className, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={cx(buttonClass({ variant, full, small }), className)} {...rest}>
      {busy ? <Spinner /> : icon && <Icon name={icon} />}
      <span>{children}</span>
    </button>
  );
}

type ButtonLinkProps = Look & { href: string; children: ReactNode; external?: boolean } & Omit<ComponentProps<typeof Link>, 'href' | 'children'>;

export function ButtonLink({ variant, full, small, icon, href, external, children, className, ...rest }: ButtonLinkProps) {
  const classes = cx(buttonClass({ variant, full, small }), className);
  const content = (
    <>
      {icon && <Icon name={icon} />}
      <span>{children}</span>
    </>
  );
  // Other hosts open in a new tab and learn nothing about the page the person came from.
  if (external) {
    return <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>{content}</a>;
  }
  return <Link href={href} className={classes} {...rest}>{content}</Link>;
}

export function Spinner({ className = 'size-5' }: { className?: string }) {
  return <span className={cx('inline-block shrink-0 animate-spin-slow rounded-full border-2 border-current border-r-transparent', className)} aria-hidden="true" />;
}
