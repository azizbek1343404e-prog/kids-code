import { describe, expect, it } from 'vitest';
import { PRODUCT } from '@/config/product';
import { getMessages } from '@/lib/i18n';
import { formatSom } from '@/lib/money';
import { format, searchKey, uzbekLetters } from '@/lib/typography';

function* strings(value: unknown, path = ''): Generator<[string, string]> {
  if (typeof value === 'string') yield [path, value];
  else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) yield* strings(item, path ? `${path}.${key}` : key);
}

describe('Uzbek texts', () => {
  it('turns plain apostrophes and quotes into the right letters', () => {
    expect(uzbekLetters(`to'g'ri ma'lumot, "O'zbek" tili`)).toBe('toʻgʻri maʼlumot, “Oʻzbek” tili');
  });

  it('has no leftovers in any text', () => {
    const code = /\.(code|href|id|raw)$/;
    const texts = [...strings(getMessages())].filter(([path]) => !code.test(path));
    expect(texts.length).toBeGreaterThan(150);
    for (const [path, text] of texts) {
      expect(text.trim(), path).not.toBe('');
      expect(text, path).not.toMatch(/\p{L}'\p{L}/u);
      expect(text, path).not.toContain('{product}');
    }
    // A key named "code" keeps its letters as they are typed. That is right for programs and wrong for sentences.
    const programs = [...strings(getMessages())].filter(([path]) => path.endsWith('.code')).map(([path]) => path);
    expect(programs.filter((path) => !path.startsWith('mentor.lessons.'))).toEqual([]);
    expect(getMessages().emails.reset.subject).toContain(PRODUCT.name);
  });
});

describe('helpers', () => {
  it('fills placeholders and leaves unknown ones visible', () => {
    expect(format('{a} va {b}', { a: 1 })).toBe('1 va {b}');
  });
  it('searches without caring about apostrophes and case', () => {
    expect(searchKey("SO'M")).toBe(searchKey('soʻm'));
  });
  it('shows tiyin as so‘m', () => {
    expect(formatSom(2_500_000)).toBe('25\u00a0000');
    expect(formatSom(150)).toBe('1,50');
  });
});
