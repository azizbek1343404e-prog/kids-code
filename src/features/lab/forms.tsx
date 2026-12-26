'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiForm, Choices, SubmitButton, TextField, type Choice } from '@/components/ui/form';
import { useUi } from '@/components/ui/provider';
import { Icon } from '@/components/ui/icon';
import type { Messages } from '@/lib/i18n';

type LabText = Messages['lab'];

const plain = { autoCapitalize: 'none', autoComplete: 'off', spellCheck: false } as const;
const urlInput = { ...plain, type: 'url', inputMode: 'url', maxLength: 500 } as const;

export type SavedServer = { mode: string; baseUrl: string; paymeUrl: string; clickPrepareUrl: string; clickCompleteUrl: string; accountField: string };

export function ServerForm({ projectId, saved, t, devHosts }: { projectId: string; saved: SavedServer; t: LabText['server']; devHosts: string }) {
  const router = useRouter();
  const { toast } = useUi();
  const [mode, setMode] = useState(saved.mode === 'own' ? 'own' : 'sample');
  const separate = saved.mode === 'own' && !saved.baseUrl;
  return (
    <ApiForm
      path={`/api/projects/${projectId}/lab`}
      method="PATCH"
      onDone={() => {
        toast(t.saved);
        router.refresh();
      }}
    >
      <Choices
        name="mode"
        label={t.title}
        value={mode}
        onChange={setMode}
        choices={[{ value: 'sample', label: t.sample, text: t.sampleText }, { value: 'own', label: t.own, text: t.ownText }]}
      />
      {mode === 'own' && (
        <div className="space-y-5">
          <TextField {...urlInput} name="baseUrl" label={t.baseUrl} hint={devHosts ? `${t.baseUrlHint} ${devHosts}` : t.baseUrlHint} placeholder={t.baseUrlPlaceholder} defaultValue={saved.baseUrl} />
          <details open={separate} className="group rounded-control border border-line">
            <summary className="flex min-h-12 items-center justify-between gap-3 px-4 font-medium text-muted hover:text-text">
              {t.more}
              <Icon name="plus" className="size-5 group-open:rotate-45" />
            </summary>
            <div className="space-y-5 px-4 pt-1 pb-5">
              <TextField {...urlInput} name="paymeUrl" label={t.paymeUrl} defaultValue={separate ? saved.paymeUrl : ''} />
              <TextField {...urlInput} name="clickPrepareUrl" label={t.clickPrepareUrl} defaultValue={separate ? saved.clickPrepareUrl : ''} />
              <TextField {...urlInput} name="clickCompleteUrl" label={t.clickCompleteUrl} defaultValue={separate ? saved.clickCompleteUrl : ''} />
              <TextField {...plain} name="accountField" label={t.accountField} hint={t.accountFieldHint} defaultValue={saved.accountField} maxLength={32} />
            </div>
          </details>
        </div>
      )}
      <SubmitButton variant="secondary">{t.save}</SubmitButton>
    </ApiForm>
  );
}

export function PaymentForm({ projectId, t, providers, orderHint, defaults }: { projectId: string; t: Pick<LabText['pay'], 'orderId' | 'amount' | 'submit'>; providers: { label: string; choices: Choice[] }; orderHint: string; defaults: { provider: string; orderId: string; amount: string } }) {
  return (
    <ApiForm<{ url: string }> path={`/api/projects/${projectId}/lab/payments`} onDone={({ url }) => window.location.assign(url)}>
      <Choices name="provider" label={providers.label} choices={providers.choices} defaultValue={defaults.provider} compact />
      <TextField {...plain} name="orderId" label={t.orderId} hint={orderHint} defaultValue={defaults.orderId} maxLength={64} />
      <TextField {...plain} name="amount" label={t.amount} inputMode="numeric" defaultValue={defaults.amount} maxLength={12} />
      <SubmitButton icon="arrow">{t.submit}</SubmitButton>
    </ApiForm>
  );
}

type CheckText = Pick<LabText['check'], 'start' | 'again' | 'busy' | 'settings' | 'mode' | 'auto' | 'autoText' | 'manual' | 'manualText' | 'orders' | 'ordersHint' | 'price'>;

export function CheckForm({ projectId, provider, t, ran, saved }: { projectId: string; provider: string; t: CheckText; ran: boolean; saved: { mode: string; orders: string; price: string } }) {
  const router = useRouter();
  const [mode, setMode] = useState(saved.mode === 'manual' ? 'manual' : 'auto');
  const [busy, setBusy] = useState(false);
  return (
    <ApiForm
      path={`/api/projects/${projectId}/lab/check`}
      toBody={(values) => {
        setBusy(true);
        return { ...values, provider };
      }}
      onDone={() => {
        setBusy(false);
        router.refresh();
      }}
      onProblem={() => setBusy(false)}
    >
      <details open={mode === 'manual'} className="group rounded-control border border-line">
        <summary className="flex min-h-12 items-center justify-between gap-3 px-4 font-medium text-muted hover:text-text">
          {t.settings}
          <Icon name="sliders" />
        </summary>
        <div className="space-y-5 px-4 pt-1 pb-5">
          <Choices name="checkMode" label={t.mode} value={mode} onChange={setMode} choices={[{ value: 'auto', label: t.auto, text: t.autoText }, { value: 'manual', label: t.manual, text: t.manualText }]} />
          {mode === 'manual' && (
            <>
              <TextField {...plain} name="checkOrders" label={t.orders} hint={t.ordersHint} defaultValue={saved.orders} maxLength={700} />
              <TextField {...plain} name="checkPrice" label={t.price} inputMode="numeric" defaultValue={saved.price} maxLength={12} />
            </>
          )}
        </div>
      </details>
      <SubmitButton icon="play">{ran ? t.again : t.start}</SubmitButton>
      <p role="status" className="text-center text-muted empty:hidden">{busy ? t.busy : ''}</p>
    </ApiForm>
  );
}
