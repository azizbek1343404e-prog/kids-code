import type { Metadata } from 'next';
import { ButtonLink, buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ScrollNav } from '@/components/ui/scroll-nav';
import { EmptyState, PageHeader } from '@/components/ui/surface';
import { CategoryTile, FilterChip, ItemCard } from '@/features/catalog/parts';
import { CATEGORIES, type Category } from '@/features/catalog/schema';
import { applyFilters, catalogHref, readFilters, savedIds, SWITCHES, visibleItems } from '@/features/catalog/service';
import { currentUser } from '@/lib/auth';
import { format, getMessages } from '@/lib/i18n';

export function generateMetadata(): Metadata {
  const t = getMessages().catalog;
  return { title: t.title, description: t.lead };
}

/** Work without an account and on a phone, so anybody can start with them at once. */
const START_HERE = ['open-meteo', 'openfreemap'];

export default async function CatalogPage({ searchParams }: PageProps<'/catalog'>) {
  const [user, query, all] = await Promise.all([currentUser(), searchParams, visibleItems()]);
  const t = getMessages().catalog;
  const filters = readFilters(query);
  // Guests have nothing saved, so an old link to saved entries shows everything instead of an empty page.
  if (!user) filters.saved = false;
  const isStart = catalogHref(filters) === '/catalog';
  const saved = await savedIds(user?.id);
  const items = isStart ? [] : applyFilters(all, filters, saved, (category) => t.categories[category as Category]);
  const nothingSaved = filters.saved && saved.size === 0;

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} lead={t.lead} />

      <form action="/catalog" method="get" role="search" className="flex gap-2">
        <label htmlFor="catalog-search" className="sr-only">{t.search.label}</label>
        <input key={filters.q} id="catalog-search" type="search" name="q" defaultValue={filters.q} placeholder={t.search.placeholder} maxLength={80} enterKeyHint="search" className="control min-w-0 flex-1" />
        {filters.category && <input type="hidden" name="category" value={filters.category} />}
        {SWITCHES.filter((name) => filters[name]).map((name) => <input key={name} type="hidden" name={name} value="1" />)}
        <button type="submit" className={buttonClass()}>
          <Icon name="search" />
          <span className="sr-only sm:not-sr-only">{t.search.action}</span>
        </button>
      </form>

      {!isStart && (
        <ScrollNav label={t.categoryLabel} current={filters.category ?? ''}>
          <ul className="flex w-max gap-2">
            <li><FilterChip href={catalogHref(filters, { category: null })} active={!filters.category}>{t.all}</FilterChip></li>
            {CATEGORIES.map((category) => (
              <li key={category}><FilterChip href={catalogHref(filters, { category })} active={filters.category === category}>{t.categories[category]}</FilterChip></li>
            ))}
          </ul>
        </ScrollNav>
      )}

      <nav aria-label={t.filterLabel}>
        <ul className="flex flex-wrap gap-2">
          {SWITCHES.filter((name) => name !== 'saved' || user).map((name) => (
            <li key={name}><FilterChip href={catalogHref(filters, { [name]: !filters[name] })} active={filters[name]}>{t.filters[name]}</FilterChip></li>
          ))}
        </ul>
      </nav>

      {isStart ? (
        <>
          <section aria-labelledby="need-title" className="space-y-3">
            <h2 id="need-title" className="text-xl">{t.need}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CATEGORIES.map((category) => ({ category, count: all.filter((item) => item.category === category).length }))
                .filter(({ count }) => count > 0)
                .map(({ category, count }) => <li key={category}><CategoryTile category={category} count={count} /></li>)}
            </ul>
          </section>
          <section aria-labelledby="start-title" className="space-y-3">
            <h2 id="start-title" className="text-xl">{t.startHere.title}</h2>
            <p className="text-muted">{t.startHere.text}</p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {START_HERE.flatMap((slug) => all.filter((item) => item.slug === slug)).map((item) => <li key={item.id}><ItemCard item={item} /></li>)}
            </ul>
          </section>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-muted">{format(t.count, { count: items.length })}</p>
            {items.length > 0 && <ButtonLink href="/catalog" variant="ghost" small icon="x">{t.clear}</ButtonLink>}
          </div>
          {items.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">{items.map((item) => <li key={item.id}><ItemCard item={item} as="h2" showCategory={!filters.category} /></li>)}</ul>
          ) : (
            <EmptyState icon={nothingSaved ? 'star' : 'search'} title={nothingSaved ? t.savedEmpty.title : t.empty.title} text={nothingSaved ? t.savedEmpty.text : t.empty.text}>
              <ButtonLink href="/catalog">{t.clear}</ButtonLink>
            </EmptyState>
          )}
        </>
      )}

      <p className="text-sm text-dim">{t.notListed}</p>
    </div>
  );
}
