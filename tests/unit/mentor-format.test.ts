import { describe, expect, it } from 'vitest';
import { mapOutsideCode, splitCode, toBlocks, toInline } from '@/features/mentor/format';
import { uzbekLetters } from '@/lib/typography';

describe('mentor texts', () => {
  it('are split into paragraphs, lists and code', () => {
    expect(toBlocks('Birinchi\nqator\n\n- bir\n- **ikki**\n\n1. uch\n2) to‘rt\nkeyin\n```js\nconst a = 1;\n\n- bu kod\n```\n## Sarlavha')).toEqual([
      { kind: 'text', text: 'Birinchi\nqator' },
      { kind: 'list', ordered: false, items: ['bir', '**ikki**'] },
      { kind: 'list', ordered: true, items: ['uch', 'to‘rt'] },
      { kind: 'text', text: 'keyin' },
      { kind: 'code', lang: 'js', text: 'const a = 1;\n\n- bu kod' },
      { kind: 'text', text: '**Sarlavha**' },
    ]);
  });

  it('survive a fence that was never closed, and an empty text', () => {
    expect(splitCode('Mana:\n```python\nprint(1)')).toEqual([{ code: false, lang: '', text: 'Mana:' }, { code: true, lang: 'python', text: 'print(1)' }]);
    expect(toBlocks('')).toEqual([]);
    expect(toBlocks('```\n```')).toEqual([{ kind: 'code', lang: '', text: '' }]);
  });

  it('know bold and code inside a line, and leave everything else as text', () => {
    expect(toInline('a **b** `c **d**` e')).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'bold', text: 'b' },
      { kind: 'text', text: ' ' },
      { kind: 'code', text: 'c **d**' },
      { kind: 'text', text: ' e' },
    ]);
    expect(toInline('**`x`** [havola](https://x.uz) <b>')).toEqual([{ kind: 'bold', text: 'x' }, { kind: 'text', text: ' [havola](https://x.uz) <b>' }]);
    expect(toInline('5 ** 2 ` *')).toEqual([{ kind: 'text', text: '5 ** 2 ` *' }]);
  });

  it('get Uzbek letters outside of code only', () => {
    expect(mapOutsideCode("Bu yo'q.\n```js\nconst a = `yo'q ${'b'}`;\n```\nG'oya `o'zgar`", uzbekLetters)).toBe("Bu yoʻq.\n```js\nconst a = `yo'q ${'b'}`;\n```\nGʻoya `o'zgar`");
  });
});
