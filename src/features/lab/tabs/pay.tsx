import { ActionButton } from '@/components/ui/dialog';
import { Card, CardTitle, EmptyState, Pill, type PillTone } from '@/components/ui/surface';
import type { LabAccount } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { format, getMessages } from '@/lib/i18n';
import { formatSom } from '@/lib/money';
import { formatDateTime } from '@/lib/time';
import type { PaymentStatus } from '../checkout';
import { PaymentForm } from '../forms';
import { suggestOrderId } from '../service';

export const STATUS_TONE: Record<PaymentStatus, PillTone> = { new: 'neutral', created: 'amber', paid: 'green', failed: 'red', cancelled: 'neutral', expired: 'neutral' };

export async function PayTab({ lab }: { lab: LabAccount }) {
  const { lab: t, common } = getMessages();
  const { projectId } = lab;
  const [payments, orderId] = await Promise.all([db.labPayment.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' }, take: 15 }), suggestOrderId(projectId)]);
  const own = lab.mode === 'own';
  return (
    <div className="space-y-5">
      <Card className="space-y-5">
        <div className="space-y-2">
          <CardTitle icon="card">{t.pay.title}</CardTitle>
          <p className="text-muted">{t.pay.text}</p>
        </div>
        <PaymentForm
          projectId={projectId}
          t={{ orderId: t.pay.orderId, amount: t.pay.amount, submit: t.pay.submit }}
          providers={{ label: t.providerLabel, choices: [{ value: 'payme', label: t.providers.payme }, { value: 'click', label: t.providers.click }] }}
          orderHint={own ? t.pay.orderHintOwn : t.pay.orderHintSample}
          defaults={{ provider: payments[0]?.provider ?? 'payme', orderId: own ? `KC-TEST-${orderId}` : orderId, amount: own ? '1000' : '25000' }}
        />
      </Card>

      <section aria-labelledby="recent-title" className="space-y-3">
        <h2 id="recent-title" className="text-lg">{t.pay.recent}</h2>
        {payments.length === 0 ? (
          <EmptyState icon="card" title={t.pay.empty} text={t.pay.emptyText} />
        ) : (
          <ul className="space-y-2.5">
            {payments.map((payment) => {
              const status = payment.status as PaymentStatus;
              return (
                <li key={payment.id} className="glass flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4">
                  <div className="min-w-0">
                    <p className="font-semibold">{`${formatSom(payment.amount)} ${common.currency}`}</p>
                    <p className="text-sm break-all text-muted">{format(t.pay.order, { order: payment.orderId })}</p>
                    <p className="text-sm text-dim">{`${t.providers[payment.provider as 'payme' | 'click']} · ${formatDateTime(payment.createdAt)}`}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Pill tone={STATUS_TONE[status]}>{t.pay.statuses[status]}</Pill>
                    {status === 'created' && <ActionButton label={t.pay.retry} path={`/api/pay/${payment.id}/retry`} icon="refresh" small />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
