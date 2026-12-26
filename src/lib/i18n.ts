import 'server-only';
import { PRODUCT } from '@/config/product';
import uz from '@/locales/uz';
import { format, mapTexts, uzbekLetters } from '@/lib/typography';

/** A new language must have exactly the same shape as Uzbek. */
export type Messages = typeof uz;

const withProduct = (messages: Messages): Messages => mapTexts(messages, (text) => text.replaceAll('{product}', PRODUCT.name));

const LOCALES = {
  uz: withProduct(mapTexts(uz, uzbekLetters)),
} satisfies Record<string, Messages>;

export type Locale = keyof typeof LOCALES;
export const DEFAULT_LOCALE: Locale = 'uz';

/**
 * Only the server knows all texts. Client components receive the strings they need as props,
 * which keeps pages small on slow phones and leaves the choice of language in one place.
 */
export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return LOCALES[locale];
}

export { format };
