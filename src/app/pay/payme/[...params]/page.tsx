import type { Metadata } from 'next';
import { CheckoutPage } from '@/features/lab/checkout-page';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().lab.checkout.title, robots: { index: false } });

const decode = (part: string): string => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

export default async function PaymeStylePage({ params }: PageProps<'/pay/payme/[...params]'>) {
  // base64 may contain "/", so the text can arrive in several parts.
  return <CheckoutPage provider="payme" link={(await params).params.map(decode).join('/')} />;
}
