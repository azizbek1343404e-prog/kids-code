'use client';

import { useRouter } from 'next/navigation';
import { DialogButton } from '@/components/ui/dialog';
import { ApiForm, SubmitButton, TextArea } from '@/components/ui/form';
import { useUi } from '@/components/ui/provider';
import type { Messages } from '@/lib/i18n';

type Props = { siteId: string; title: string; t: Pick<Messages['admin']['sites'], 'takeDown' | 'takeDownText' | 'reasonLabel' | 'reasonHint' | 'stopped'> };

export function TakeDown({ siteId, title, t }: Props) {
  const router = useRouter();
  const { toast } = useUi();
  return (
    <DialogButton label={t.takeDown} title={title} variant="danger" icon="flag" small>
      {(close) => (
        <ApiForm
          path={`/api/admin/sites/${siteId}`}
          method="PATCH"
          toBody={({ reason }) => ({ action: 'take_down', reason })}
          onDone={() => {
            close();
            toast(t.stopped);
            router.refresh();
          }}
        >
          <p className="text-muted">{t.takeDownText}</p>
          <TextArea name="reason" label={t.reasonLabel} hint={t.reasonHint} rows={3} maxLength={300} />
          <SubmitButton variant="danger">{t.takeDown}</SubmitButton>
        </ApiForm>
      )}
    </DialogButton>
  );
}
