import { clickAmount, clickCall, prepareIdOf, readClick, wantCode } from './click';
import { PAYME_LIFETIME_MS, PAYME_REASON, paymeCall, readPayme, wantResult, type PaymeMethod } from './payme';
import type { Card, Got, Provider, ShopAccount, Transport } from './types';

/** new: nothing opened yet. created: the shop has an open transaction that is not finished. */
export type PaymentStatus = 'new' | 'created' | 'paid' | 'failed' | 'cancelled' | 'expired';

/** The part of a LabPayment row the checkout works with. */
export type Payment = {
  provider: string;
  orderId: string;
  amount: number;
  card: string;
  status: string;
  externalId: string;
  docId: string;
  merchantTxn: string;
  state: number;
  reason: number | null;
  createdTime: Date | null;
  performedTime: Date | null;
  cancelledTime: Date | null;
};

/** One line on the payment page. `card` and `wait` are events without a request. */
export type CheckoutStep = { operation: string; got: Got | null };

type Context = {
  account: ShopAccount;
  payment: Payment;
  send: Transport;
  /** Called when the shop's answer was not accepted. */
  fail?: () => void;
  now?: () => Date;
};

export type CheckoutResult = { payment: Payment; steps: CheckoutStep[] };

const REASONS: Record<Card, number> = {
  success: PAYME_REASON.executionError,
  no_funds: PAYME_REASON.cardError,
  expired_card: PAYME_REASON.cardError,
  user_cancel: PAYME_REASON.executionError,
  timeout: PAYME_REASON.timeout,
};
const ENDINGS: Record<Card, PaymentStatus> = { success: 'paid', no_funds: 'failed', expired_card: 'failed', user_cancel: 'cancelled', timeout: 'expired' };

/** An unfinished Payme style payment loses its force 12 hours after it was created. */
export const hasExpired = (payment: Pick<Payment, 'provider' | 'status' | 'createdTime'>, now: Date): boolean =>
  payment.provider === 'payme' && payment.status === 'created' && payment.createdTime !== null && now.getTime() - payment.createdTime.getTime() > PAYME_LIFETIME_MS;

/** Plays the payment system: takes a new payment through the calls that fit the chosen card. */
export async function runCheckout(context: Context): Promise<CheckoutResult> {
  const steps: CheckoutStep[] = [];
  const opened = await open(context, steps);
  if (opened.status !== 'created') return { payment: opened, steps };
  return finish({ ...context, payment: opened }, steps);
}

/** Sends the last call again after a server problem, or closes a payment that is too old. */
export const resumeCheckout = (context: Context): Promise<CheckoutResult> => finish(context, []);

function stepRecorder({ fail }: Context, steps: CheckoutStep[]) {
  return (operation: string, got: Got | null): boolean => {
    steps.push({ operation, got });
    if (got) fail?.();
    return got === null;
  };
}

async function open(context: Context, steps: CheckoutStep[]): Promise<Payment> {
  const { account, payment, send, now = () => new Date() } = context;
  const step = stepRecorder(context, steps);
  const card = payment.card as Card;
  const failed: Payment = { ...payment, status: 'failed' };

  if ((payment.provider as Provider) === 'payme') {
    const call = async (method: PaymeMethod, params: Record<string, unknown>) => readPayme(await send(paymeCall(account, method, params)));
    const order = { amount: payment.amount, account: { [account.accountField]: payment.orderId } };
    if (!step('CheckPerformTransaction', wantResult(await call('CheckPerformTransaction', order), { allow: { is: true } }))) return failed;
    if (card === 'expired_card') {
      steps.push({ operation: 'card', got: null });
      return failed;
    }
    const time = now();
    const reply = await call('CreateTransaction', { id: payment.externalId, time: time.getTime(), ...order });
    if (!step('CreateTransaction', wantResult(reply, { create_time: 'time', transaction: 'id', state: { is: 1 } }))) return failed;
    return { ...payment, status: 'created', state: 1, createdTime: time, merchantTxn: 'result' in reply ? String(reply.result.transaction).slice(0, 100) : '' };
  }

  if (card === 'expired_card') {
    steps.push({ operation: 'card', got: null });
    return failed;
  }
  const time = now();
  const reply = readClick(await send(clickCall(account, { transId: payment.externalId, docId: payment.docId, orderId: payment.orderId, amount: clickAmount(payment.amount), action: '0' }, { now: time })));
  const merchantTxn = prepareIdOf(reply).slice(0, 100);
  const got = wantCode(reply, 0) ?? (merchantTxn ? null : { is: 'missing' as const, values: { field: 'merchant_prepare_id' } });
  if (!step('Prepare', got)) return failed;
  return { ...payment, status: 'created', state: 1, createdTime: time, merchantTxn };
}

async function finish(context: Context, steps: CheckoutStep[]): Promise<CheckoutResult> {
  const { account, payment, send, now = () => new Date() } = context;
  const step = stepRecorder(context, steps);
  const time = now();
  const card: Card = hasExpired(payment, time) ? 'timeout' : (payment.card as Card);
  // The shop's clock cannot be moved, so the waiting is only shown and the cancellation is real.
  if (card === 'timeout') steps.push({ operation: 'wait', got: null });

  let done: boolean;
  if ((payment.provider as Provider) === 'payme') {
    const method = card === 'success' ? 'PerformTransaction' : 'CancelTransaction';
    const reply = readPayme(await send(paymeCall(account, method, { id: payment.externalId, ...(card !== 'success' && { reason: REASONS[card] }) })));
    done = step(method, wantResult(reply, card === 'success' ? { transaction: 'id', perform_time: 'time', state: { is: 2 } } : { transaction: 'id', cancel_time: 'time', state: { is: -1 } }));
  } else {
    const request = { transId: payment.externalId, docId: payment.docId, orderId: payment.orderId, amount: clickAmount(payment.amount), action: '1', prepareId: payment.merchantTxn };
    // Which negative code the real system sends for each case is not verified, so shops must look only at the sign.
    const reply = readClick(await send(clickCall(account, card === 'success' ? request : { ...request, error: -1, errorNote: 'Payment failed' }, { now: time })));
    done = step('Complete', wantCode(reply, card === 'success' ? 0 : -9));
  }

  // The transaction stays open until the shop answers properly, then "retry" can finish it.
  if (!done) return { payment, steps };
  const paid = card === 'success';
  return {
    steps,
    payment: {
      ...payment,
      status: ENDINGS[card],
      state: paid ? 2 : -1,
      reason: paid ? null : REASONS[card],
      performedTime: paid ? time : null,
      cancelledTime: paid ? null : time,
    },
  };
}
