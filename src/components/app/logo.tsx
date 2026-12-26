import Link from 'next/link';
import { PRODUCT } from '@/config/product';

/** The mark is a cursor between brackets, so it survives a change of the product name. */
export function Logo({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2.5 font-display text-[1.05rem] font-semibold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <path d="M11 6 3 16l8 10M21 6l8 10-8 10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="13.5" y="9" width="5" height="14" rx="1.5" className="fill-lime" />
      </svg>
      <span>{PRODUCT.name}</span>
    </Link>
  );
}
