import { Icon } from '@/components/ui/icon';
import { getMessages } from '@/lib/i18n';

/** Shown on every lab and checkout screen: this is a simulator, not a payment company. */
export function LabLabel({ detailed }: { detailed?: boolean }) {
  const t = getMessages().lab;
  return (
    <div className="rounded-control border border-amber/45 bg-amber/8 px-4 py-3">
      <p className="flex items-center gap-2 font-semibold text-amber"><Icon name="shield" /> {t.label}</p>
      {detailed && <p className="mt-1 text-sm text-muted">{t.labelText}</p>}
    </div>
  );
}
