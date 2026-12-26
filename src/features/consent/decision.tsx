'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useHydrated, useUi } from '@/components/ui/provider';
import { callApi } from '@/lib/api-client';
import type { Messages } from '@/lib/i18n';

type Decision = 'grant' | 'decline' | 'withdraw';

export function ConsentDecision({ token, status, t }: { token: string; status: string; t: Pick<Messages['consent'], 'grant' | 'decline' | 'withdraw' | 'grantAgain'> }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { text, toast } = useUi();
  const [busy, setBusy] = useState<Decision | null>(null);

  async function decide(decision: Decision) {
    setBusy(decision);
    const result = await callApi(`/api/consent/${encodeURIComponent(token)}`, { body: { decision }, texts: text });
    setBusy(null);
    if (!result.ok) return toast(result.problem.message, 'error');
    router.refresh();
    window.scrollTo({ top: 0 });
  }

  const button = (decision: Decision, label: string, variant: 'primary' | 'secondary' | 'danger') => (
    <Button full variant={variant} busy={busy === decision} disabled={!hydrated || busy !== null} onClick={() => decide(decision)}>{label}</Button>
  );
  if (status === 'granted') return button('withdraw', t.withdraw, 'danger');
  if (status === 'pending') {
    return (
      <div className="space-y-3">
        {button('grant', t.grant, 'primary')}
        {button('decline', t.decline, 'secondary')}
      </div>
    );
  }
  return button('grant', t.grantAgain, 'secondary');
}
