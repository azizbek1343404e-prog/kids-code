import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { ActionButton } from '@/components/ui/dialog';
import { Card, CardTitle, Facts, Notice, PageHeader } from '@/components/ui/surface';
import { ItemCard, Lines, StatusPill } from '@/features/catalog/parts';
import { alternativeFor, fitFor, isStale, needsAlternative } from '@/features/catalog/rules';
import type { Category, YesNo } from '@/features/catalog/schema';
import { savedIds, visibleItems } from '@/features/catalog/service';
import { currentUser } from '@/lib/auth';
import { format, getMessages } from '@/lib/i18n';
import { formatDate } from '@/lib/time';

const load = cache(async (slug: string) => {
  const all = await visibleItems();
  return { all, item: all.find((entry) => entry.slug === slug) };
});

export async function generateMetadata({ params }: PageProps<'/catalog/[slug]'>): Promise<Metadata> {
  const { item } = await load((await params).slug);
  return item ? { title: item.name, description: item.summary } : {};
}

export default async function CatalogItemPage({ params }: PageProps<'/catalog/[slug]'>) {
  const [{ slug }, user] = await Promise.all([params, currentUser()]);
  const { all, item } = await load(slug);
  if (!item) notFound();
  const { catalog: t } = getMessages();
  const card = item.cardNeeded as YesNo;
  const parent = item.parentConsent as YesNo;
  const checked = item.checkedAt ? formatDate(item.checkedAt) : t.facts.never;
  const birthYear = user?.birthYear ?? null;
  const fit = birthYear === null ? null : fitFor(item, birthYear);
  const wantsOther = needsAlternative(item, birthYear);
  const alternative = wantsOther ? alternativeFor(item, all, birthYear) : null;
  const isSaved = (await savedIds(user?.id)).has(item.id);
  const fitText = fit && (fit === 'fits' && item.minAge === 0 ? t.fit.fitsNoAccount : format(t.fit[fit], { age: item.minAge ?? '' }));

  return (
    <div className="space-y-5">
      <PageHeader title={item.name} lead={item.summary} back={{ href: `/catalog?category=${item.category}`, label: t.categories[item.category as Category] }}>
        <StatusPill status={item.status} />
      </PageHeader>

      {fitText && (
        <Notice tone={fit === 'fits' ? 'success' : fit === 'young' || fit === 'soon' ? 'warning' : 'info'} title={t.fit.title}>
          <p>{fitText}</p>
        </Notice>
      )}
      {card === 'yes' && <Notice tone="warning">{t.fit.card}</Notice>}
      {wantsOther && (
        <section aria-labelledby="alternative-title" className="space-y-3">
          <h2 id="alternative-title" className="text-lg">{t.alternative.title}</h2>
          {alternative ? (
            <ItemCard item={alternative} />
          ) : (
            <Card className="space-y-3">
              <h3 className="text-lg">{t.alternative.ownTitle}</h3>
              <p className="text-muted">{t.alternative.ownText}</p>
              <ButtonLink href={user ? '/dashboard' : '/signup'} variant="secondary">{t.alternative.ownAction}</ButtonLink>
            </Card>
          )}
        </section>
      )}

      <Card className="space-y-3">
        <CardTitle icon="check">{t.facts.gives}</CardTitle>
        <Lines text={item.gives} />
      </Card>
      {item.limits && (
        <Card className="space-y-3">
          <CardTitle icon="info">{t.facts.limits}</CardTitle>
          <Lines text={item.limits} />
        </Card>
      )}
      <Card className="space-y-4">
        <CardTitle icon="shield">{t.facts.rules}</CardTitle>
        <Facts
          items={[
            { label: t.facts.duration, value: item.duration || t.facts.cardValues.unknown },
            { label: t.facts.card, value: t.facts.cardValues[card] },
            { label: t.facts.age, value: item.minAge === null ? t.facts.cardValues.unknown : item.minAge === 0 ? t.facts.ageNone : item.minAge },
            { label: t.facts.parent, value: t.facts.parentValues[parent] },
            { label: t.facts.checked, value: checked },
          ]}
        />
        {item.ageNote && <p className="text-muted">{item.ageNote}</p>}
      </Card>

      {item.status === 'verified' && isStale(item) ? (
        <Notice tone="warning" title={t.status.staleTitle}>{format(t.status.staleText, { date: checked })}</Notice>
      ) : (
        <Notice tone={item.status === 'verified' ? 'info' : 'warning'}>
          <p>{item.status === 'verified' ? format(t.status.verifiedText, { date: checked }) : t.status.unverifiedText}</p>
          {item.status === 'verified' && item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-lime underline underline-offset-4">{t.status.source}</a>}
        </Notice>
      )}

      <div className="space-y-3">
        <ButtonLink href={item.officialUrl} external icon="external" full>{t.official}</ButtonLink>
        <p className="text-center text-sm text-dim">{t.officialHint}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {user ? (
            <ActionButton key={String(isSaved)} label={isSaved ? t.unsave : t.save} icon="star" path={`/api/catalog/${item.id}/save`} method={isSaved ? 'DELETE' : 'POST'} doneText={isSaved ? t.unsaved : t.saved} full />
          ) : (
            <ButtonLink href={`/login?next=/catalog/${item.slug}`} variant="secondary" icon="star" full>{t.saveGuest}</ButtonLink>
          )}
          <ButtonLink href={`/report?kind=catalog&id=${item.id}`} variant="secondary" icon="flag" full>{t.report}</ButtonLink>
        </div>
      </div>
    </div>
  );
}
