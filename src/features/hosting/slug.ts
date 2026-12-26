import { searchKey } from '@/lib/typography';

/** Addresses the platform may need itself. "p-" is taken by private previews. */
const RESERVED = new Set([
  'www', 'admin', 'administrator', 'api', 'app', 'auth', 'account', 'blog', 'cdn', 'dev', 'docs', 'ftp', 'help', 'login', 'mail', 'news', 'ns1', 'ns2', 'root', 'security',
  'server', 'signup', 'smtp', 'static', 'status', 'support', 'system', 'test', 'yordam', 'boshqaruv', 'hisob', 'kirish',
]);

/** Names that would make a page look like somebody else's service. Long ones count anywhere, short ones only as a whole word. */
const BRANDS = ['kidscode', 'payme', 'paycom', 'uzcard', 'paynet', 'telegram', 'instagram', 'facebook', 'whatsapp', 'youtube', 'tiktok', 'google', 'paypal', 'mygov', 'roblox', 'robux'];
const BRAND_WORDS = new Set(['click', 'humo', 'uzum', 'bank', 'visa', 'mastercard', 'soliq', 'apple', 'steam', 'olx']);

export function slugProblem(slug: string): 'SLUG_FORMAT' | 'SLUG_RESERVED' | null {
  if (!/^[a-z0-9](?:[a-z0-9]|-(?!-)){1,28}[a-z0-9]$/.test(slug)) return 'SLUG_FORMAT';
  const plain = slug.replaceAll('-', '');
  const taken = RESERVED.has(slug) || slug.startsWith('p-') || BRANDS.some((name) => plain.includes(name)) || slug.split('-').some((word) => BRAND_WORDS.has(word));
  return taken ? 'SLUG_RESERVED' : null;
}

/** "Kitob do'koni" becomes "kitob-dokoni". */
export function slugFrom(name: string): string {
  const slug = searchKey(name).replace(/[^a-z0-9]+/g, '-').slice(0, 26).replace(/^-+|-+$/g, '');
  return slugProblem(slug) ? 'mening-saytim' : slug;
}
