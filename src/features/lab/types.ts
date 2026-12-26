export type Provider = 'payme' | 'click';
export type Card = 'success' | 'no_funds' | 'expired_card' | 'user_cancel' | 'timeout';
export const CARDS: readonly Card[] = ['success', 'no_funds', 'expired_card', 'user_cancel', 'timeout'];

/** Why a request never got a usable answer. Texts: `problems` in src/locales/<locale>/lab.ts. */
export type CallProblem =
  | 'URL_INVALID'
  | 'ADDRESS_BLOCKED'
  | 'PORT_BLOCKED'
  | 'DNS_FAILED'
  | 'CONNECT_FAILED'
  | 'TLS_FAILED'
  | 'TIMEOUT'
  | 'RESPONSE_TOO_LARGE'
  | 'TOO_MANY_REDIRECTS';

/** How the request proves that it comes from the payment system. */
export type AuthKind = 'valid' | 'wrong' | 'none';

export type LabCall = {
  provider: Provider;
  /** Method name, or Prepare / Complete. */
  operation: string;
  auth: AuthKind;
  url: string;
  headers: Record<string, string>;
  body: string;
};

export type LabReply = { durationMs: number; headers: Record<string, string>; body: string } & (
  | { status: number; problem?: undefined }
  | { status?: undefined; problem: CallProblem }
);

/** Delivers a call to a shop: over the internet, or to the built-in sample shop. */
export type Transport = (call: LabCall) => Promise<LabReply>;

/** What was wrong with an answer. Texts: `got` in src/locales/<locale>/lab.ts. */
export type Got = {
  is: 'problem' | 'http' | 'not_json' | 'no_result' | 'no_error_field' | 'error' | 'result' | 'field' | 'missing' | 'changed' | 'not_listed' | 'listed_outside';
  problem?: CallProblem;
  values?: Record<string, string | number>;
};

/** Everything needed to talk to one shop. A LabAccount row fits. */
export type ShopAccount = {
  merchantId: string;
  paymeKey: string;
  clickServiceId: number;
  clickMerchantId: number;
  clickSecret: string;
  accountField: string;
  paymeUrl: string;
  clickPrepareUrl: string;
  clickCompleteUrl: string;
};
