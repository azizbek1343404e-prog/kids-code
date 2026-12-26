'use client';

import { useRouter } from 'next/navigation';
import { ApiForm, CheckField, SelectField, SubmitButton, TextArea, TextField } from '@/components/ui/form';
import { useUi } from '@/components/ui/provider';
import type { CatalogInput } from './schema';

type Option = { value: string; label: string };
type Texts = Record<
  'name' | 'slug' | 'slugHint' | 'category' | 'summary' | 'summaryHint' | 'gives' | 'limits' | 'linesHint' | 'duration' | 'durationHint' | 'longTerm' | 'cardNeeded'
  | 'minAge' | 'minAgeHint' | 'parentConsent' | 'ageNote' | 'officialUrl' | 'sourceUrl' | 'sourceHint' | 'checkedAt' | 'status' | 'alternativeSlug' | 'hidden',
  string
>;

type Props = {
  /** Without an id a new entry is created. */
  id?: string;
  item: CatalogInput;
  t: Texts;
  submit: string;
  done: string;
  options: { categories: Option[]; yesNo: Option[]; statuses: Option[]; alternatives: Option[] };
};

export function CatalogForm({ id, item, t, submit, done, options }: Props) {
  const router = useRouter();
  const { toast } = useUi();
  return (
    <ApiForm
      path={id ? `/api/admin/catalog/${id}` : '/api/admin/catalog'}
      method={id ? 'PATCH' : 'POST'}
      toBody={(values) => ({
        ...values,
        minAge: values.minAge?.trim() ? Number(values.minAge) : null,
        longTerm: values.longTerm === 'yes',
        hidden: values.hidden === 'yes',
      })}
      onDone={() => {
        toast(done);
        router.push('/admin/catalog');
        router.refresh();
      }}
    >
      <TextField name="name" label={t.name} defaultValue={item.name} maxLength={80} />
      <TextField name="slug" label={t.slug} hint={t.slugHint} defaultValue={item.slug} maxLength={60} autoCapitalize="none" spellCheck={false} />
      <SelectField name="category" label={t.category} options={options.categories} defaultValue={item.category} />
      <SelectField name="status" label={t.status} options={options.statuses} defaultValue={item.status} />
      <TextField name="officialUrl" label={t.officialUrl} type="url" inputMode="url" defaultValue={item.officialUrl} maxLength={500} />
      <TextField name="sourceUrl" label={t.sourceUrl} hint={t.sourceHint} type="url" inputMode="url" defaultValue={item.sourceUrl} maxLength={500} />
      <TextField name="checkedAt" label={t.checkedAt} type="date" defaultValue={item.checkedAt} />
      <TextArea name="summary" label={t.summary} hint={t.summaryHint} rows={3} defaultValue={item.summary} maxLength={300} />
      <TextArea name="gives" label={t.gives} hint={t.linesHint} rows={4} defaultValue={item.gives} maxLength={1500} />
      <TextArea name="limits" label={t.limits} hint={t.linesHint} rows={4} defaultValue={item.limits} maxLength={1500} />
      <TextField name="duration" label={t.duration} hint={t.durationHint} defaultValue={item.duration} maxLength={120} />
      <CheckField name="longTerm" label={t.longTerm} defaultChecked={item.longTerm} />
      <SelectField name="cardNeeded" label={t.cardNeeded} options={options.yesNo} defaultValue={item.cardNeeded} />
      <TextField name="minAge" label={t.minAge} hint={t.minAgeHint} type="number" inputMode="numeric" min={0} max={30} defaultValue={item.minAge ?? ''} />
      <SelectField name="parentConsent" label={t.parentConsent} options={options.yesNo} defaultValue={item.parentConsent} />
      <TextArea name="ageNote" label={t.ageNote} rows={2} defaultValue={item.ageNote} maxLength={300} />
      <SelectField name="alternativeSlug" label={t.alternativeSlug} options={options.alternatives} defaultValue={item.alternativeSlug} />
      <CheckField name="hidden" label={t.hidden} defaultChecked={item.hidden} />
      <SubmitButton icon="check">{submit}</SubmitButton>
    </ApiForm>
  );
}
