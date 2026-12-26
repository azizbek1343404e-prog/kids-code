'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { DialogButton } from '@/components/ui/dialog';
import { ApiForm, SubmitButton, TextField } from '@/components/ui/form';
import { useUi } from '@/components/ui/provider';
import type { Messages } from '@/lib/i18n';

export type PublishText = Messages['hosting']['publish'];
type Props = { projectId: string; versionId: string; slug: string; host: string; t: PublishText };

function AddressForm({ projectId, versionId, slug, host, t, submit, onDone }: Props & { submit: string; onDone: () => void }) {
  const [name, setName] = useState(slug);
  return (
    <ApiForm path={`/api/projects/${projectId}/site/publish`} toBody={(values) => ({ versionId, slug: values.slug })} onDone={onDone}>
      <TextField name="slug" label={t.slug} hint={t.slugHint} value={name} onChange={(event) => setName(event.target.value.toLowerCase().replace(/\s/g, '-'))} maxLength={30} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} />
      <p className="text-sm text-dim">
        {t.full}: <span className="font-mono break-all text-text">{`${name || '…'}.${host}`}</span>
      </p>
      <SubmitButton icon="globe">{submit}</SubmitButton>
    </ApiForm>
  );
}

/** The first time a site goes online: choose the address and publish. */
export function PublishForm(props: Props) {
  const router = useRouter();
  const { toast } = useUi();
  const done = () => {
    toast(props.t.done);
    router.refresh();
  };
  return <AddressForm {...props} submit={props.t.submit} onDone={done} />;
}

export function ChangeAddress(props: Props) {
  const router = useRouter();
  const { toast } = useUi();
  return (
    <DialogButton label={props.t.change} title={props.t.change} variant="ghost" icon="edit" small>
      {(close) => (
        <>
          <p className="text-muted">{props.t.changeText}</p>
          <AddressForm
            {...props}
            submit={props.t.changeSubmit}
            onDone={() => {
              close();
              toast(props.t.changed);
              router.refresh();
            }}
          />
        </>
      )}
    </DialogButton>
  );
}
