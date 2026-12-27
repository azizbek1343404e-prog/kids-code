/** The small part of Markdown that mentor texts use. No links, pictures or HTML: anything else stays plain text. */
export type Block =
  | { kind: 'code'; lang: string; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'text'; text: string };

export type Inline = { kind: 'text' | 'bold' | 'code'; text: string };

type Part = { code: boolean; lang: string; text: string };

/** Separates fenced code from everything else. A fence that was never closed runs to the end. */
export function splitCode(text: string): Part[] {
  const parts: Part[] = [];
  let open: Part = { code: false, lang: '', text: '' };
  const close = () => {
    const body = open.text.replace(/\n$/, '');
    if (open.code || body.trim()) parts.push({ ...open, text: body });
  };
  for (const line of text.split('\n')) {
    const fence = /^\s*```+\s*([\w+#.-]*)/.exec(line);
    if (fence) {
      close();
      open = { code: !open.code, lang: open.code ? '' : (fence[1] ?? ''), text: '' };
    } else {
      open.text += `${line}\n`;
    }
  }
  close();
  return parts;
}

/** Changes only what is read as a text, never a program. */
export const mapOutsideCode = (text: string, change: (text: string) => string): string =>
  splitCode(text)
    .map((part) => (part.code ? `\`\`\`${part.lang}\n${part.text}\n\`\`\`` : change(part.text)))
    .join('\n');

const ITEM = /^\s*(?:[-*•]|(\d{1,2})[.)])\s+/;

export function toBlocks(text: string): Block[] {
  return splitCode(text).flatMap((part): Block[] => {
    if (part.code) return [{ kind: 'code', lang: part.lang, text: part.text }];
    const blocks: Block[] = [];
    let last: Block | undefined;
    for (const line of part.text.split('\n')) {
      const item = ITEM.exec(line);
      if (!line.trim()) {
        last = undefined;
      } else if (item) {
        const ordered = item[1] !== undefined;
        if (last?.kind !== 'list' || last.ordered !== ordered) blocks.push((last = { kind: 'list', ordered, items: [] }));
        last.items.push(line.slice(item[0].length));
      } else if (last?.kind === 'text') {
        last.text += `\n${line}`;
      } else {
        // A heading is shown as a bold line.
        blocks.push((last = { kind: 'text', text: line.replace(/^#{1,6}\s+(.*)$/, '**$1**') }));
      }
    }
    return blocks;
  });
}

export function toInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let from = 0;
  for (const match of text.matchAll(/`([^`\n]+)`|\*\*([^*\n]+)\*\*/g)) {
    if (match.index > from) parts.push({ kind: 'text', text: text.slice(from, match.index) });
    parts.push(match[1] !== undefined ? { kind: 'code', text: match[1] } : { kind: 'bold', text: (match[2] ?? '').replaceAll('`', '') });
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push({ kind: 'text', text: text.slice(from) });
  return parts;
}
