import { Icon } from '@/components/ui/icon';
import { Card, CardTitle } from '@/components/ui/surface';
import { format, getMessages } from '@/lib/i18n';
import { siteLimits } from '../drafts';
import { ZipForm } from '../zip-form';

export async function ZipTab({ projectId, hasSite }: { projectId: string; hasSite: boolean }) {
  const { hosting, errors } = getMessages();
  const t = hosting.zip;
  const { zipMb, files } = await siteLimits();
  return (
    <div className="space-y-5">
      <Card className="space-y-5">
        <CardTitle icon="upload">{t.title}</CardTitle>
        {hasSite && <p className="text-muted">{t.replace}</p>}
        <ZipForm projectId={projectId} maxMb={zipMb} t={t} hint={format(t.hint, { zip: zipMb, files })} tooBig={format(errors.ZIP_TOO_BIG, { max: zipMb })} />
      </Card>
      <Card className="space-y-4">
        <CardTitle icon="folder">{t.how.title}</CardTitle>
        <ul className="list-disc space-y-2 pl-5 text-muted">{t.how.items.map((item) => <li key={item}>{item}</li>)}</ul>
        <p className="flex items-start gap-3 text-sm text-dim"><Icon name="pin" className="mt-0.5 size-4" />{t.photos}</p>
      </Card>
    </div>
  );
}
