'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Navigation that scrolls sideways on a phone and keeps the current item in sight. */
export function ScrollNav({ label, current, children }: { label: string; current: string; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = nav.current;
    const item = box?.querySelector<HTMLElement>('[aria-current]');
    if (box && item) box.scrollLeft = item.offsetLeft - (box.clientWidth - item.offsetWidth) / 2;
  }, [current]);
  return <nav ref={nav} aria-label={label} className="scroll-x relative -mx-4 px-4 py-1 sm:mx-0 sm:px-0">{children}</nav>;
}
