'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/surface';

type CrashText = { title: string; text: string; retry: string };
const CrashContext = createContext<CrashText>({ title: '', text: '', retry: '' });

/** Error screens are client components and cannot ask the server for texts, so the root layout hands them over. */
export function CrashTexts({ value, children }: { value: CrashText; children: ReactNode }) {
  return <CrashContext value={value}>{children}</CrashContext>;
}

export function CrashScreen({ retry }: { error: Error; retry: () => void }) {
  const text = useContext(CrashContext);
  return (
    <EmptyState icon="alert" title={text.title} text={text.text}>
      <Button icon="refresh" onClick={retry}>{text.retry}</Button>
    </EmptyState>
  );
}
