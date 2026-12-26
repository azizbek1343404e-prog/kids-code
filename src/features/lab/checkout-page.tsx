import { Logo } from '@/components/app/logo';
import { SkipLink } from '@/components/app/shell';
import { EmptyState } from '@/components/ui/surface';
import { env } from '@/config/env';
import { currentUser } from '@/lib/auth';
import { format, getMessages } from '@/lib/i18n';
import { formatSom } from '@/lib/money';
import { CheckoutForm } from './checkout-form';
import { LabLabel } from './label';
import type { LinkProblem } from './links';
import { readCheckout } from './service';
import { CARDS, type Provider } from './types';

/** The test payment page. Anyone with the link can open it, as in a real shop. */
export async function CheckoutPage({ provider, link }: { provider: Provider; link: string }) {
  const { lab, common } = getMessages();
  const t = lab.checkout;
  const found = await readCheckout(provider, link);
  const user = await currentUser();
  return (
    <>
      <SkipLink />
      <header className="mx-auto w-full max-w-md px-4 py-3"><Logo href={user ? '/dashboard' : '/'} /></header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-md space-y-5 px-4 pt-2 pb-16 outline-none">
        <LabLabel />
        {'problem' in found ? (
          <>
            <h1 className="text-2xl">{t.title}</h1>
            <EmptyState icon="alert" title={t.badTitle} text={format(t.bad[found.problem as LinkProblem], { field: found.field })} />
          </>
        ) : (
          <>
            <div className="glass space-y-1.5 p-5">
              <h1 className="font-sans text-base font-medium tracking-normal text-muted">{`${t.title} · ${lab.providers[provider]}`}</h1>
              <p className="font-display text-3xl font-semibold" data-testid="amount">{`${formatSom(found.checkout.link.amount)} ${common.currency}`}</p>
              <p className="break-all text-muted">{`${t.shop}: ${found.checkout.projectName}`}</p>
              <p className="break-all text-muted">{`${t.order}: ${found.checkout.orderId}`}</p>
            </div>
            <CheckoutForm
              provider={provider}
              link={link}
              cards={CARDS.map((value) => ({ value, ...t.card[value] }))}
              t={{ cards: t.cards, noCard: t.noCard, submit: t.submit, busy: t.busy, results: t.results, retry: t.retry, again: t.again, stepsTitle: t.steps.title }}
              back={backLink(found.checkout.link.returnUrl)}
              log={user?.id === found.checkout.ownerId ? { href: `/projects/${found.checkout.lab.projectId}/lab?tab=log`, label: t.openLog } : undefined}
            />
          </>
        )}
      </main>
    </>
  );

  /** Another site is always named, so nobody is surprised by where a link leads. */
  function backLink(returnUrl: string) {
    if (!returnUrl) return undefined;
    if (returnUrl.startsWith(`${env().APP_URL}/`)) return { href: returnUrl.slice(env().APP_URL.length), label: t.toLab };
    return { href: returnUrl, label: t.back, note: format(t.backNote, { host: new URL(returnUrl).host }) };
  }
}
