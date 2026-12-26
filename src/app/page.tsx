import Link from 'next/link';
import { FlowCard } from '@/components/app/flow-card';
import { PublicShell } from '@/components/app/shell';
import { ButtonLink } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Card } from '@/components/ui/surface';
import { currentUser } from '@/lib/auth';
import { getMessages } from '@/lib/i18n';

const DOORS: { icon: IconName; ink: string }[] = [
  { icon: 'card', ink: 'text-lime' },
  { icon: 'globe', ink: 'text-cyan' },
  { icon: 'grid', ink: 'text-pink' },
];

export default async function LandingPage() {
  const t = getMessages().landing;
  const user = await currentUser();
  const start = user ? { href: '/dashboard', label: t.open } : { href: '/signup', label: t.start };
  return (
    <PublicShell wide>
      <div className="space-y-20 lg:space-y-28">
        <section className="grid items-center gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-14 lg:pt-8">
          <div className="space-y-6">
            <p className="font-medium text-lime">{t.audience}</p>
            <h1 className="text-[1.7rem] leading-[1.2] sm:text-4xl lg:text-[2.9rem]">
              {t.title} <span className="text-lime">{t.titleTurn}</span>
            </h1>
            <p className="max-w-xl text-lg text-muted">{t.lead}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={start.href} icon="arrow">{start.label}</ButtonLink>
              <ButtonLink href="#how" variant="secondary">{t.how}</ButtonLink>
            </div>
          </div>
          <FlowCard />
        </section>

        <section id="how" aria-labelledby="walls-title" className="space-y-7">
          <div className="max-w-2xl space-y-3">
            <h2 id="walls-title" className="text-2xl sm:text-3xl">{t.walls.title}</h2>
            <p className="text-muted">{t.walls.lead}</p>
          </div>
          <ul className="grid gap-4 lg:grid-cols-3">
            {t.walls.items.map((item, index) => {
              const look = DOORS[index] ?? { icon: 'bolt', ink: 'text-lime' };
              return (
                <Card as="li" key={item.door} className="flex flex-col gap-4">
                  <p className="flex gap-2.5 text-muted">
                    <Icon name="lock" className="mt-0.5 size-5 text-red" />
                    <span>{item.wall}</span>
                  </p>
                  <h3 className={`flex items-center gap-2.5 text-lg ${look.ink}`}><Icon name={look.icon} className="size-6" />{item.door}</h3>
                  <p className="text-muted">{item.text}</p>
                </Card>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="levels-title" className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
          <div className="space-y-3">
            <h2 id="levels-title" className="text-2xl sm:text-3xl">{t.levels.title}</h2>
            <p className="text-muted">{t.levels.lead}</p>
          </div>
          <ol className="space-y-2.5">
            {t.levels.items.map((level, index) => (
              <li key={level} className="glass flex items-center gap-4 p-4" style={{ marginInlineStart: `${index * 4}%` }}>
                <span className="font-display text-xl font-semibold text-lime" aria-hidden="true">{index + 1}</span>
                <span className="font-medium">{level}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <Icon name="chat" className="size-7 text-cyan" />
            <h2 className="text-xl">{t.mentor.title}</h2>
            <p className="text-muted">{t.mentor.text}</p>
            <div className="mt-auto space-y-3 pt-2">
              <p className="ml-8 rounded-card rounded-br-md bg-glass-2 p-4"><span className="mb-1 block text-sm text-dim">{t.mentor.youLabel}</span>{t.mentor.you}</p>
              <p className="mr-8 rounded-card rounded-bl-md border border-cyan/40 bg-cyan/8 p-4"><span className="mb-1 block text-sm text-cyan">{t.mentor.answerLabel}</span>{t.mentor.answer}</p>
            </div>
          </Card>
          <Card className="space-y-4">
            <Icon name="shield" className="size-7 text-green" />
            <h2 className="text-xl">{t.parents.title}</h2>
            <p className="text-muted">{t.parents.lead}</p>
            <ul className="space-y-2.5">
              {t.parents.items.map((item) => (
                <li key={item} className="flex gap-2.5"><Icon name="check" className="mt-0.5 size-5 text-green" /><span>{item}</span></li>
              ))}
            </ul>
            <Link href="/privacy" className="inline-flex min-h-11 items-center gap-2 font-medium text-lime underline underline-offset-4">{t.parents.link}</Link>
          </Card>
        </section>

        <section className="glass flex flex-col items-center gap-4 px-5 py-12 text-center">
          <h2 className="max-w-xl text-2xl sm:text-3xl">{t.final.title}</h2>
          <p className="text-muted">{t.final.text}</p>
          <ButtonLink href={start.href} icon="arrow">{start.label}</ButtonLink>
        </section>
      </div>
    </PublicShell>
  );
}
