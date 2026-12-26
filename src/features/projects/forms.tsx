'use client';

import { useRouter } from 'next/navigation';
import { DialogButton } from '@/components/ui/dialog';
import { ApiForm, SubmitButton, TextArea, TextField } from '@/components/ui/form';
import type { IconName } from '@/components/ui/icon';
import { useUi } from '@/components/ui/provider';
import type { Messages } from '@/lib/i18n';

type ProjectText = Messages['projects'];

export function NewProjectButton({ t, label, variant = 'primary', full }: { t: Pick<ProjectText, 'name' | 'namePlaceholder' | 'nameHint' | 'create'>; label: string; variant?: 'primary' | 'secondary'; full?: boolean }) {
  const router = useRouter();
  return (
    <DialogButton label={label} title={t.create.title} variant={variant} icon="plus" full={full}>
      {() => (
        <ApiForm<{ id: string }> path="/api/projects" onDone={({ id }) => router.push(`/projects/${id}`)}>
          <TextField name="name" label={t.name} hint={t.nameHint} placeholder={t.namePlaceholder} maxLength={60} autoComplete="off" autoFocus />
          <SubmitButton>{t.create.submit}</SubmitButton>
        </ApiForm>
      )}
    </DialogButton>
  );
}

export function RenameProject({ id, name, t, save }: { id: string; name: string; t: Pick<ProjectText, 'name' | 'rename'>; save: string }) {
  const router = useRouter();
  const icon: IconName = 'edit';
  return (
    <DialogButton label={t.rename} title={t.rename} variant="ghost" icon={icon} small>
      {(close) => (
        <ApiForm
          path={`/api/projects/${id}`}
          method="PATCH"
          onDone={() => {
            close();
            router.refresh();
          }}
        >
          <TextField name="name" label={t.name} defaultValue={name} maxLength={60} autoComplete="off" autoFocus />
          <SubmitButton>{save}</SubmitButton>
        </ApiForm>
      )}
    </DialogButton>
  );
}

export function NotesForm({ id, notes, max, t, save, saved }: { id: string; notes: string; max: number; t: Pick<ProjectText, 'notes' | 'notesHint' | 'notesPlaceholder'>; save: string; saved: string }) {
  const { toast } = useUi();
  return (
    <ApiForm path={`/api/projects/${id}`} method="PATCH" onDone={() => toast(saved)}>
      <TextArea name="notes" label={t.notes} hint={t.notesHint} placeholder={t.notesPlaceholder} defaultValue={notes} rows={6} maxLength={max} />
      <SubmitButton variant="secondary" full={false}>{save}</SubmitButton>
    </ApiForm>
  );
}
