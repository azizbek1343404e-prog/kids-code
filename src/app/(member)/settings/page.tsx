import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardTitle, Facts, Notice, PageHeader, Pill, type PillTone } from '@/components/ui/surface';
import { env } from '@/config/env';
import { ChangePasswordForm, ConsentRequestForm, DeleteAccount, LogoutForm } from '@/features/account/forms';
import { consentState, type ConsentStatus } from '@/features/consent/service';
import { requireUser } from '@/lib/auth';
import { format, getMessages } from '@/lib/i18n';
import { formatDate } from '@/lib/time';

export const generateMetadata = (): Metadata => ({ title: getMessages().settings.title });

const CONSENT_TONE: Record<ConsentStatus, PillTone> = { none: 'neutral', pending: 'amber', granted: 'green', declined: 'red', withdrawn: 'red' };

export default async function SettingsPage() {
  const user = await requireUser();
  const { settings: t, auth } = getMessages();
  const consent = await consentState(user);
  return (
    <div className="space-y-6">
      <PageHeader title={t.title} />

      <Card className="space-y-5">
        <CardTitle icon="user">{t.account.title}</CardTitle>
        <Facts
          items={[
            { label: t.account.nickname, value: user.nickname },
            { label: t.account.email, value: user.email },
            { label: t.account.birthYear, value: user.birthYear },
            { label: t.account.since, value: formatDate(user.createdAt) },
          ]}
        />
        <LogoutForm label={t.sessions.logout} />
      </Card>

      {consent.needed && (
        <Card id="consent" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle icon="shield">{t.consent.title}</CardTitle>
            <Pill tone={CONSENT_TONE[consent.status]}>{t.consent.status[consent.status]}</Pill>
          </div>
          <p className="text-muted">{format(t.consent.why, { age: env().CONSENT_AGE })}</p>
          {consent.status === 'granted' && <Notice tone="success">{t.consent.grantedText}</Notice>}
          {consent.status === 'pending' && <Notice>{format(t.consent.pendingText, { email: consent.parentEmail })}</Notice>}
          {(consent.status === 'declined' || consent.status === 'withdrawn') && <Notice tone="warning">{t.consent.declinedText}</Notice>}
          {consent.status !== 'granted' && <ConsentRequestForm t={t.consent} parentEmail={consent.parentEmail} again={consent.status !== 'none'} />}
        </Card>
      )}

      <Card className="space-y-5">
        <CardTitle icon="lock">{t.password.title}</CardTitle>
        <ChangePasswordForm t={{ ...t.password, hint: auth.passwordHint }} />
        <LogoutForm label={t.sessions.logoutAll} all />
      </Card>

      <Card className="space-y-4">
        <CardTitle icon="download">{t.data.title}</CardTitle>
        <p className="text-muted">{t.data.exportText}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/api/account/export" variant="secondary" icon="download" prefetch={false} download>{t.data.export}</ButtonLink>
          <ButtonLink href="/privacy" variant="ghost">{t.account.privacy}</ButtonLink>
        </div>
      </Card>

      <Card className="space-y-4">
        <CardTitle icon="trash">{t.remove.title}</CardTitle>
        <p className="text-muted">{t.remove.text}</p>
        <DeleteAccount t={t.remove} passwordLabel={auth.password} />
      </Card>
    </div>
  );
}
