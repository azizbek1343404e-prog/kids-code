/**
 * Things a child should not hand to anybody: contacts, card numbers, keys, school and home.
 * The mentor hides them before a text is stored or sent, the public portfolio refuses them.
 */
export type PersonalKind = 'secret' | 'card' | 'phone' | 'email' | 'school' | 'address' | 'name';

/** Keys of Telegram bots, Anthropic, OpenAI, Google, GitHub and AWS, and signed tokens. */
export const KEY_SIGN = /\b\d{8,10}:[\w-]{35}\b|\bsk-[\w-]{20,}|\bAIza[\w-]{35}|\bgh[pousr]_\w{36}|\bgithub_pat_\w{22,}|\bAKIA[A-Z0-9]{16}\b|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/;

/** A phone number of Uzbekistan with the country code, however it is written. */
export const PHONE_SIGN = /(?:\+|\b)998[\s().-]{0,3}\d{2}[\s().-]{0,3}\d{3}[\s().-]{0,3}\d{2}[\s().-]{0,3}\d{2}(?!\d)/;

/** Every way of typing the apostrophe in oʻ and gʻ. */
const A = "['ʻʼ‘’`´]?";
const everywhere = (sign: RegExp): RegExp => new RegExp(sign.source, 'g');

/** Bank cards end in a check digit. Uzcard and Humo are also recognised by how they begin. */
function isCard(found: string): boolean {
  const digits = found.replace(/\D/g, '');
  const sum = [...digits].reverse().reduce((total, digit, index) => {
    const value = Number(digit) * (index % 2 ? 2 : 1);
    return total + (value > 9 ? value - 9 : value);
  }, 0);
  return /^(?:8600|9860|5614|6262)/.test(digits) || sum % 10 === 0;
}

const isExample = (email: string): boolean => /^git@|@example\.(?:com|org|net)$/i.test(email);

type Rule = {
  kind: PersonalKind;
  sign: RegExp;
  /** Second look at something that has the right shape. */
  really?: (found: string) => boolean;
};

/** Where a rule has a group called `keep`, that part stays: the name of a variable is not a secret. */
const RULES: Rule[] = [
  { kind: 'secret', sign: everywhere(KEY_SIGN) },
  { kind: 'secret', sign: /(?<keep>\b(?:Basic|Bearer)\s)[\w+/=.-]{16,}/g },
  { kind: 'secret', sign: /(?<keep>(?:password|passwd|parol|secret|token|api[_-]?key|access[_-]?key)\w{0,20}["']?\s{0,3}[:=]\s{0,3}["'])[^"'\n]{8,200}(?=["'])/gi },
  { kind: 'card', sign: /(?<![\d.,-])\d{4}(?:[ -]?\d{4}){3}(?!\d)/g, really: isCard },
  { kind: 'phone', sign: everywhere(PHONE_SIGN) },
  { kind: 'phone', sign: /\+\d{1,3}(?:[\s().-]{0,3}\d{2,4}){3,5}(?!\d)/g },
  // Without the country code only the usual spelling counts, because a plain number can be anything.
  { kind: 'phone', sign: /(?<![\d+.,-])\(?(?:9\d|88|77|7[0-68]|6[1-9]|55|50|33|20)\)?[\s-]\d{3}[\s-]\d{2}[\s-]\d{2}(?!\d)/g },
  { kind: 'phone', sign: /(?<keep>\b(?:telefon|tel|nomer)\p{L}{0,8}[\s:=-]{1,4})\d{9}(?!\d)/giu },
  { kind: 'email', sign: /[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){0,3}\.[a-z]{2,24}\b/gi, really: (found) => !isExample(found) },
  { kind: 'school', sign: new RegExp(`(?<![\\p{L}\\d])\\d{1,4}\\s?[-–]?\\s?(?:(?:sonli|umumiy|o${A}rta|davlat)\\s){0,3}(?:maktab|litsey|gimnaziya|kollej|школ|лице[йея]|гимнази|shkola)\\p{L}*`, 'giu') },
  { kind: 'school', sign: /(?:maktab|litsey|школ|лицей|school)\p{L}*\s?(?:№|#|raqami)\s?\d{1,4}/giu },
  { kind: 'address', sign: new RegExp(`(?:\\p{L}[\\p{L}'ʻʼ‘’-]{1,30}\\s){1,2}(?:ko${A}cha|mahalla|mavze|улиц|ул\\.|street)\\p{L}*(?:[\\s,-]{1,3}\\d{1,4}(?:\\s?-?\\s?(?:uy|xonadon|дом|кв)\\p{L}*)?){1,3}`, 'giu') },
  // "3-uy vazifasi" is homework, not a house.
  { kind: 'address', sign: /(?<![\p{L}\d])\d{1,4}\s?[-–]\s?(?:uy|xonadon)(?!\p{L}*\s?(?:vazifa|ish))\p{L}*/giu },
  { kind: 'name', sign: /(?<keep>(?:[Ii]smim|[Mm]y name is|[Мм]еня зовут)[\s:-]{1,3})\p{Lu}[\p{L}'ʻʼ‘’]{1,30}\s\p{Lu}[\p{L}'ʻʼ‘’]{2,30}/gu },
  { kind: 'name', sign: /(?<keep>[Ff]amiliyam[\s:-]{1,3})\p{Lu}[\p{L}'ʻʼ‘’]{2,30}/gu },
];

/** Replaces everything personal and says which kinds were found. */
export function hidePersonal(text: string, mask: (kind: PersonalKind) => string): { text: string; kinds: PersonalKind[] } {
  const kinds = new Set<PersonalKind>();
  let result = text;
  for (const { kind, sign, really } of RULES) {
    result = result.replace(sign, (found: string, ...rest: unknown[]) => {
      if (really && !really(found)) return found;
      kinds.add(kind);
      const groups = rest.at(-1);
      const keep = groups && typeof groups === 'object' ? (groups as { keep?: string }).keep : undefined;
      return `${keep ?? ''}${mask(kind)}`;
    });
  }
  return { text: result, kinds: [...kinds] };
}

export const findPersonal = (text: string): PersonalKind[] => hidePersonal(text, () => ' ').kinds;

/** Removes known values, such as the test keys of a project, also in the form a request carries them. */
export function hideValues(text: string, values: string[], mask: string): string {
  return values.filter((value) => value.length >= 6).reduce((result, value) => result.replaceAll(value, mask), text);
}
