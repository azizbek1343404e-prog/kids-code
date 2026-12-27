import { CodeBlock } from '@/components/ui/copy';
import { toBlocks, toInline } from './format';

/** Shows a mentor text. Everything is a React text node, so an answer can never bring its own HTML or links. */
export function MentorText({ text, canCall }: { text: string; canCall?: boolean }) {
  const line = (part: string) => <Line text={part} canCall={canCall} />;
  return (
    <div className="space-y-3">
      {toBlocks(text).map((block, index) => {
        if (block.kind === 'code') return <CodeBlock key={index} code={block.text} title={block.lang === 'text' ? undefined : block.lang} />;
        if (block.kind === 'text') return <p key={index} className="whitespace-pre-line">{line(block.text)}</p>;
        const List = block.ordered ? 'ol' : 'ul';
        return (
          <List key={index} className={`space-y-1.5 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
            {block.items.map((item, place) => <li key={place}>{line(item)}</li>)}
          </List>
        );
      })}
    </div>
  );
}

/** `canCall`: our own text for a child in danger. A tap on a number opens the phone with it, the call stays a decision of the child. */
function Line({ text, canCall }: { text: string; canCall?: boolean }) {
  return toInline(text).map((part, index) => {
    if (canCall && /^\d{3,4}$/.test(part.text)) return <a key={index} href={`tel:${part.text}`} className="inline-block min-h-6 px-1 font-semibold text-lime underline underline-offset-4">{part.text}</a>;
    if (part.kind === 'bold') return <strong key={index} className="font-semibold">{part.text}</strong>;
    if (part.kind === 'code') return <code key={index} className="rounded-md bg-glass-2 px-1.5 py-0.5 font-mono text-[0.9em]">{part.text}</code>;
    return part.text;
  });
}
