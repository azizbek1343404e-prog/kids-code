import type { Metadata } from 'next';
import { Card, Notice, PageHeader } from '@/components/ui/surface';
import { env } from '@/config/env';
import { KEPT_MESSAGES } from '@/features/mentor/schema';
import { format, getMessages } from '@/lib/i18n';

export const generateMetadata = (): Metadata => ({ title: getMessages().privacy.title });

export default function PrivacyPage() {
  const t = getMessages().privacy;
  const { CONSENT_AGE, SUPPORT_EMAIL } = env();
  return (
    <div className="space-y-6">
      <PageHeader title={t.title} lead={t.lead} />
      {t.sections.map((section) => (
        <Card key={section.title} className="space-y-3">
          <h2 className="text-lg">{section.title}</h2>
          <ul className="list-disc space-y-2 pl-5 text-muted marker:text-lime">
            {section.points.map((point) => <li key={point}>{format(point, { age: CONSENT_AGE, kept: KEPT_MESSAGES })}</li>)}
          </ul>
        </Card>
      ))}
      {SUPPORT_EMAIL && <p className="text-muted">{format(t.contact, { email: SUPPORT_EMAIL })}</p>}
      <Notice tone="warning">{t.draft}</Notice>
    </div>
  );
}
