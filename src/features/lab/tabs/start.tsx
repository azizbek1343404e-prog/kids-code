import { ButtonLink } from '@/components/ui/button';
import { CopyValue } from '@/components/ui/copy';
import { ActionButton } from '@/components/ui/dialog';
import { Card, CardTitle } from '@/components/ui/surface';
import { env } from '@/config/env';
import type { LabAccount } from '@/generated/prisma/client';
import { format, getMessages } from '@/lib/i18n';
import { ServerForm } from '../forms';
import { baseUrlOf } from '../service';

export function StartTab({ lab, hasPayments }: { lab: LabAccount; hasPayments: boolean }) {
  const t = getMessages().lab;
  const devHosts = env().LAB_DEV_HOSTS;
  return (
    <div className="space-y-5">
      {!hasPayments && (
        <section aria-labelledby="first-title" className="glass space-y-4 border-lime/45 p-5 sm:p-6">
          <h2 id="first-title" className="text-xl">{t.first.title}</h2>
          <p className="text-muted">{t.first.text}</p>
          <ButtonLink href={`/projects/${lab.projectId}/lab?tab=pay`} icon="arrow">{t.first.action}</ButtonLink>
        </section>
      )}
      <Card className="space-y-6">
        <div className="space-y-2">
          <CardTitle icon="key">{t.keys.title}</CardTitle>
          <p className="text-muted">{t.keys.text}</p>
        </div>
        <div className="space-y-4">
          <h3 className="text-base text-lime">{t.providers.payme}</h3>
          <CopyValue label={t.keys.merchantId} value={lab.merchantId} />
          <CopyValue label={t.keys.paymeKey} value={lab.paymeKey} secret />
        </div>
        <div className="space-y-4">
          <h3 className="text-base text-lime">{t.providers.click}</h3>
          <CopyValue label={t.keys.serviceId} value={String(lab.clickServiceId)} />
          <CopyValue label={t.keys.clickMerchantId} value={String(lab.clickMerchantId)} />
          <CopyValue label={t.keys.clickSecret} value={lab.clickSecret} secret />
        </div>
        <ActionButton
          label={t.keys.rotate}
          path={`/api/projects/${lab.projectId}/lab/rotate`}
          variant="ghost"
          icon="refresh"
          small
          doneText={t.keys.rotated}
          confirm={{ title: t.keys.rotateTitle, text: t.keys.rotateText, action: t.keys.rotateConfirm }}
        />
      </Card>
      <Card>
        <ServerForm
          // New values from the server replace what the form remembers.
          key={`${lab.mode}${lab.paymeUrl}${lab.clickPrepareUrl}${lab.clickCompleteUrl}${lab.accountField}`}
          projectId={lab.projectId}
          saved={{ mode: lab.mode, baseUrl: baseUrlOf(lab), paymeUrl: lab.paymeUrl, clickPrepareUrl: lab.clickPrepareUrl, clickCompleteUrl: lab.clickCompleteUrl, accountField: lab.accountField }}
          t={t.server}
          devHosts={devHosts.length > 0 ? format(t.server.devHint, { hosts: devHosts.map((host) => `http://${host}`).join(', ') }) : ''}
        />
      </Card>
    </div>
  );
}
