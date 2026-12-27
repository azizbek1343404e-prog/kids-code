/** US dollars per million tokens, which is the same number as millionths of a dollar per token. */
type Price = { input: number; output: number; cacheRead: number };

/** Read on 2026-12-27, for prompts below 100 000 tokens. Check them when MENTOR_MODEL or the price list changes. */
const PRICES: Record<string, Price> = {
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-6': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
};

/** For a model that is not in the list: the dearest price, so the monthly cap holds in any case. */
const UNKNOWN: Price = { input: 10, output: 50, cacheRead: 10 };

/** Writing to the prompt cache costs a quarter more than ordinary input. */
const CACHE_WRITE = 1.25;

const priceOf = (model: string): Price => (Object.hasOwn(PRICES, model) ? PRICES[model] : undefined) ?? UNKNOWN;

export type Tokens = { input: number; cacheWrite: number; cacheRead: number; output: number };

/** Millionths of a dollar. */
export function costOf(model: string, tokens: Tokens): number {
  const price = priceOf(model);
  return Math.ceil(tokens.input * price.input + tokens.cacheWrite * price.input * CACHE_WRITE + tokens.cacheRead * price.cacheRead + tokens.output * price.output);
}

/** What a request may add around our own text. */
const OVERHEAD_TOKENS = 600;

/** A token is never shorter than one byte, so this is more than a request of this size can cost. */
export const highestCost = (model: string, bytes: number, maxOutput: number): number =>
  costOf(model, { input: 0, cacheWrite: bytes + OVERHEAD_TOKENS, cacheRead: 0, output: maxOutput });
