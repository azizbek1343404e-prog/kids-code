import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { CrashTexts } from '@/components/app/crash';
import { UiProvider } from '@/components/ui/provider';
import { env } from '@/config/env';
import { PRODUCT } from '@/config/product';
import { DEFAULT_LOCALE, getMessages } from '@/lib/i18n';
import './globals.css';

export function generateMetadata(): Metadata {
  const { tagline } = getMessages().common;
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: `${PRODUCT.name}: ${tagline}`, template: `%s · ${PRODUCT.name}` },
    description: getMessages().landing.lead,
    applicationName: PRODUCT.name,
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#070a0f', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: ReactNode }) {
  const { ui, crash, retry } = getMessages().common;
  return (
    <html lang={DEFAULT_LOCALE}>
      <body>
        <UiProvider text={ui}>
          <CrashTexts value={{ ...crash, retry }}>{children}</CrashTexts>
        </UiProvider>
      </body>
    </html>
  );
}
