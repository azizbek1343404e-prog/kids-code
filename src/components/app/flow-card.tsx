import { Icon } from '@/components/ui/icon';
import { getMessages } from '@/lib/i18n';

/** The core of the product in one picture: a test payment passing through the shop's server. */
export function FlowCard() {
  const { flow } = getMessages().landing;
  return (
    <figure aria-label={flow.label} className="glass relative mx-auto w-full max-w-sm overflow-hidden p-5 sm:p-6">
      <p className="text-sm text-dim">{`${flow.title} · ${flow.order}`}</p>
      <p className="font-display text-2xl font-semibold">{flow.amount}</p>
      <ol className="mt-5">
        {flow.steps.map((step, index) => (
          <li key={step} className="relative flex animate-step items-center gap-3 pb-5" style={{ animationDelay: `${0.35 + index * 0.55}s` }}>
            {/* The line that joins the steps */}
            <span className="absolute top-8 bottom-0 left-4 w-px bg-line-strong" aria-hidden="true" />
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-cyan/60 bg-cyan/12 text-cyan"><Icon name="check" className="size-4" /></span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <div className="flex animate-step items-center gap-3 rounded-control bg-lime px-4 py-3.5 text-ink" style={{ animationDelay: '2s' }}>
        <Icon name="check" className="size-6" />
        <span className="font-display text-lg font-semibold">{flow.done}</span>
      </div>
      <figcaption className="mt-3 text-center text-sm text-dim">{flow.note}</figcaption>
    </figure>
  );
}
