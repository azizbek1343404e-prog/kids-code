'use client';

import { useState } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { ApiForm, Choices, SubmitButton, TextArea } from '@/components/ui/form';
import { EmptyState } from '@/components/ui/surface';

type Texts = { reason: string; details: string; detailsHint: string; optional: string; send: string; sentTitle: string; sentText: string; back: string };

export function ReportForm({ kind, targetId, reasons, back, max, t }: { kind: string; targetId: string; reasons: { value: string; label: string }[]; back: string; max: number; t: Texts }) {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <div role="status">
        <EmptyState icon="check" title={t.sentTitle} text={t.sentText}>
          <ButtonLink href={back} variant="secondary">{t.back}</ButtonLink>
        </EmptyState>
      </div>
    );
  }
  return (
    <ApiForm path="/api/reports" toBody={(values) => ({ kind, targetId, reason: values.reason, details: values.details ?? '' })} onDone={() => setSent(true)}>
      <Choices name="reason" label={t.reason} choices={reasons} />
      <TextArea name="details" label={t.details} hint={t.detailsHint} optional={t.optional} rows={4} maxLength={max} />
      <SubmitButton icon="flag">{t.send}</SubmitButton>
    </ApiForm>
  );
}
