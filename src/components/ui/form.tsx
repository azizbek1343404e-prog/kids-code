'use client';

import { createContext, useContext, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { callApi, type ApiProblem } from '@/lib/api-client';
import { Button } from './button';
import { cx } from './cx';
import { Icon, type IconName } from './icon';
import { useHydrated, useUi } from './provider';
import { Notice } from './surface';

type FormState = { busy: boolean; fields: Record<string, string> };
const FormContext = createContext<FormState>({ busy: false, fields: {} });

type Values = Record<string, string>;

type ApiFormProps<T> = {
  path: string;
  method?: 'POST' | 'PATCH' | 'DELETE';
  /** Turns the field values into the request body. By default they are sent as they are. */
  toBody?: (values: Values, form: FormData) => unknown;
  onDone: (data: T, values: Values) => void | Promise<void>;
  onProblem?: (problem: ApiProblem) => void;
  children: ReactNode;
  className?: string;
};

/**
 * A form that talks to our API. It shows field errors next to the fields, puts the cursor on the
 * first wrong one, and keeps what was typed. `method="post"` makes sure that even without
 * JavaScript a password never lands in the address bar.
 */
export function ApiForm<T = unknown>({ path, method, toBody, onDone, onProblem, children, className }: ApiFormProps<T>) {
  const { text } = useUi();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const values: Values = {};
    for (const [name, value] of data) if (typeof value === 'string') values[name] = value;
    setBusy(true);
    setProblem(null);
    const result = await callApi<T>(path, { method, body: toBody ? toBody(values, data) : values, texts: text });
    if (result.ok) {
      try {
        await onDone(result.data, values);
      } finally {
        setBusy(false);
      }
      return;
    }
    setBusy(false);
    setProblem(result.problem);
    onProblem?.(result.problem);
    const first = Object.keys(result.problem.fields ?? {})[0];
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  const shownElsewhere = Object.keys(problem?.fields ?? {}).some((name) => name !== 'form');
  return (
    <FormContext value={{ busy, fields: problem?.fields ?? {} }}>
      <form ref={formRef} method="post" noValidate onSubmit={submit} className={cx('space-y-5', className)}>
        {children}
        {problem && !shownElsewhere && <Notice tone="error" role="alert">{problem.fields?.form ?? problem.message}</Notice>}
      </form>
    </FormContext>
  );
}

export function SubmitButton({ children, icon, full = true, variant, small, disabled }: { children: ReactNode; icon?: IconName; full?: boolean; variant?: 'primary' | 'secondary' | 'danger'; small?: boolean; disabled?: boolean }) {
  const { busy } = useContext(FormContext);
  const hydrated = useHydrated();
  return (
    <Button type="submit" busy={busy} disabled={!hydrated || disabled} icon={icon} full={full} variant={variant} small={small}>
      {children}
    </Button>
  );
}

type FieldShellProps = { id: string; label: string; hint?: string; error?: string; optional?: string; children: ReactNode };

function FieldShell({ id, label, hint, error, optional, children }: FieldShellProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-medium">
        {label}
        {optional && <span className="ml-1.5 text-sm font-normal text-dim">({optional})</span>}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-sm text-dim">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm font-medium text-red">
          <Icon name="alert" className="mt-0.5 size-4" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

type Shared = { name: string; label: string; hint?: string; optional?: string };

function useField(name: string, hint?: string) {
  const id = useId();
  const { fields } = useContext(FormContext);
  const error = fields[name];
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return { id, error, aria: { 'aria-invalid': error ? true : undefined, 'aria-describedby': described } };
}

export function TextField({ name, label, hint, optional, className, type = 'text', ...rest }: Shared & Omit<ComponentProps<'input'>, 'name' | 'id'>) {
  const { id, error, aria } = useField(name, hint);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <input id={id} name={name} type={type} className={cx('control', className)} {...aria} {...rest} />
    </FieldShell>
  );
}

export function PasswordField({ name, label, hint, autoComplete }: Shared & { autoComplete: 'current-password' | 'new-password' }) {
  const { id, error, aria } = useField(name, hint);
  const { text } = useUi();
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input id={id} name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} maxLength={200} className="control pr-28" {...aria} />
        <button type="button" onClick={() => setVisible((now) => !now)} aria-pressed={visible} className="absolute inset-y-0.5 right-0.5 min-h-11 rounded-control px-3 text-sm font-medium text-muted hover:text-text">
          {visible ? text.hide : text.show}
        </button>
      </div>
    </FieldShell>
  );
}

export function TextArea({ name, label, hint, optional, className, rows = 5, ...rest }: Shared & Omit<ComponentProps<'textarea'>, 'name' | 'id'>) {
  const { id, error, aria } = useField(name, hint);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <textarea id={id} name={name} rows={rows} className={cx('control resize-y', className)} {...aria} {...rest} />
    </FieldShell>
  );
}

export function SelectField({ name, label, hint, optional, options, ...rest }: Shared & { options: { value: string; label: string }[] } & Omit<ComponentProps<'select'>, 'name' | 'id'>) {
  const { id, error, aria } = useField(name, hint);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <select id={id} name={name} className="control" {...aria} {...rest}>
        {options.map((option) => <option key={option.value} value={option.value} className="bg-ink-2 text-text">{option.label}</option>)}
      </select>
    </FieldShell>
  );
}

export type Choice = { value: string; label: string; text?: string };

/** Radio buttons drawn as large cards or as a compact switch. */
export function Choices({ name, label, choices, defaultValue, value, onChange, compact }: { name: string; label: string; choices: Choice[]; defaultValue?: string; value?: string; onChange?: (value: string) => void; compact?: boolean }) {
  const { fields } = useContext(FormContext);
  const id = useId();
  const error = fields[name];
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 font-medium">{label}</legend>
      <div className={compact ? 'flex gap-1.5 rounded-[1.1rem] border border-line bg-glass p-1.5' : 'grid gap-2.5 sm:grid-cols-2'}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cx(
              'cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-lime',
              compact
                ? 'flex min-h-11 flex-1 items-center justify-center rounded-control px-3 text-center font-medium text-muted has-checked:bg-lime has-checked:text-ink'
                : 'flex gap-3 rounded-control border border-line-strong bg-glass p-4 has-checked:border-lime has-checked:bg-lime/8',
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              className={compact ? 'sr-only' : 'mt-1 size-4.5 shrink-0 accent-lime'}
              {...(value === undefined ? { defaultChecked: choice.value === defaultValue } : { checked: value === choice.value })}
              onChange={() => onChange?.(choice.value)}
            />
            <span className="min-w-0">
              <span className={compact ? undefined : 'block font-semibold'}>{choice.label}</span>
              {choice.text && <span className="mt-0.5 block text-sm text-muted">{choice.text}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-red">{error}</p>}
    </fieldset>
  );
}

export function CheckField({ name, label, defaultChecked, checked, onChange, disabled }: { name: string; label: ReactNode; defaultChecked?: boolean; checked?: boolean; onChange?: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input
        type="checkbox"
        name={name}
        value="yes"
        disabled={disabled}
        className="mt-0.5 size-5 shrink-0 accent-lime"
        {...(checked === undefined ? { defaultChecked } : { checked })}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <span className="min-w-0">{label}</span>
    </label>
  );
}
