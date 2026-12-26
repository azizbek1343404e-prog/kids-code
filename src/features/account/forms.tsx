'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiForm, PasswordField, SubmitButton, TextField } from '@/components/ui/form';
import { useUi } from '@/components/ui/provider';
import { DialogButton } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/surface';
import type { Messages } from '@/lib/i18n';

type AuthText = Messages['auth'];

/** A full page load after signing in or out: no page may keep data of the previous visitor. */
const leaveTo = (path: string) => window.location.assign(path);

const emailProps = { name: 'email', type: 'email', autoComplete: 'email', inputMode: 'email', autoCapitalize: 'none', spellCheck: false } as const;

export function SignUpForm({ t }: { t: AuthText }) {
  return (
    <ApiForm path="/api/auth/signup" onDone={() => leaveTo('/dashboard')}>
      <TextField name="nickname" label={t.nickname} hint={t.nicknameHint} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} />
      <TextField {...emailProps} label={t.email} hint={t.emailHint} />
      <TextField name="birthYear" label={t.birthYear} hint={t.birthYearHint} inputMode="numeric" autoComplete="bday-year" maxLength={4} />
      <PasswordField name="password" label={t.password} hint={t.passwordHint} autoComplete="new-password" />
      <SubmitButton>{t.signup.submit}</SubmitButton>
    </ApiForm>
  );
}

export function LoginForm({ t, next }: { t: AuthText; next: string }) {
  return (
    <ApiForm path="/api/auth/login" onDone={() => leaveTo(next)}>
      <TextField {...emailProps} label={t.email} />
      <PasswordField name="password" label={t.password} autoComplete="current-password" />
      <SubmitButton>{t.login.submit}</SubmitButton>
      <Link href="/forgot-password" className="flex min-h-11 items-center justify-center font-medium text-lime underline underline-offset-4">{t.login.forgot}</Link>
    </ApiForm>
  );
}

export function ForgotForm({ t }: { t: AuthText }) {
  const [sent, setSent] = useState(false);
  if (sent) return <Notice tone="success" role="status" title={t.forgot.sentTitle}>{t.forgot.sent}</Notice>;
  return (
    <ApiForm path="/api/auth/forgot" onDone={() => setSent(true)}>
      <TextField {...emailProps} label={t.email} />
      <SubmitButton>{t.forgot.submit}</SubmitButton>
    </ApiForm>
  );
}

export function ResetForm({ t, token }: { t: AuthText; token: string }) {
  return (
    <ApiForm path="/api/auth/reset" toBody={(values) => ({ ...values, token })} onDone={() => leaveTo('/dashboard')}>
      <PasswordField name="password" label={t.newPassword} hint={t.passwordHint} autoComplete="new-password" />
      <SubmitButton>{t.reset.submit}</SubmitButton>
    </ApiForm>
  );
}

export function ChangePasswordForm({ t }: { t: Messages['settings']['password'] & { hint: string } }) {
  const { toast } = useUi();
  const [version, setVersion] = useState(0);
  return (
    <ApiForm
      key={version}
      path="/api/auth/password"
      onDone={() => {
        toast(t.done);
        setVersion(version + 1);
      }}
    >
      <PasswordField name="current" label={t.current} autoComplete="current-password" />
      <PasswordField name="password" label={t.next} hint={t.hint} autoComplete="new-password" />
      <SubmitButton variant="secondary">{t.submit}</SubmitButton>
    </ApiForm>
  );
}

export function LogoutForm({ label, all }: { label: string; all?: boolean }) {
  return (
    <ApiForm path="/api/auth/logout" toBody={() => ({ all: Boolean(all) })} onDone={() => leaveTo('/')}>
      <SubmitButton variant="secondary" icon="logout">{label}</SubmitButton>
    </ApiForm>
  );
}

export function DeleteAccount({ t, passwordLabel }: { t: Messages['settings']['remove']; passwordLabel: string }) {
  return (
    <DialogButton label={t.action} title={t.confirmTitle} variant="danger" icon="trash" full>
      {() => (
        <ApiForm path="/api/account/delete" onDone={() => leaveTo('/')}>
          <p className="text-muted">{t.confirmText}</p>
          <PasswordField name="password" label={passwordLabel} autoComplete="current-password" />
          <SubmitButton variant="danger">{t.confirm}</SubmitButton>
        </ApiForm>
      )}
    </DialogButton>
  );
}

export function ConsentRequestForm({ t, parentEmail, again }: { t: Messages['settings']['consent']; parentEmail: string; again: boolean }) {
  const router = useRouter();
  const { toast } = useUi();
  return (
    <ApiForm
      path="/api/consent"
      onDone={() => {
        toast(t.sent);
        router.refresh();
      }}
    >
      <TextField name="parentEmail" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="off" label={t.parentEmail} hint={t.parentEmailHint} defaultValue={parentEmail} />
      <SubmitButton variant={again ? 'secondary' : 'primary'}>{again ? t.resend : t.submit}</SubmitButton>
    </ApiForm>
  );
}
