import type { Metadata } from 'next';
import { CheckoutPage } from '@/features/lab/checkout-page';
import { getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().lab.checkout.title, robots: { index: false } });

export default async function ClickStylePage({ searchParams }: PageProps<'/pay/click'>) {
  const pairs = Object.entries(await searchParams).flatMap(([name, value]) => (typeof value === 'string' ? [[name, value]] : []));
  return <CheckoutPage provider="click" link={new URLSearchParams(pairs).toString()} />;
}
