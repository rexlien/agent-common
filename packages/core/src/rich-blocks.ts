export const RICH_MESSAGE_LIMIT = 64 * 1024;

// Shared detection and category metadata. Add a format here and its renderer in
// RichBlockCard; Console and Terminal then use the same behavior automatically.
export const richBlockFormats = {
  mermaid: { label: 'Mermaid', languages: ['mermaid'], title: 'Mermaid diagram', hint: 'Ask for a fenced mermaid block.', defaultPreview: true },
  html: { label: 'HTML', languages: ['html', 'htm'], title: 'HTML preview', hint: 'Ask for a fenced html block or a complete HTML document.', defaultPreview: true },
  markdown: { label: 'Markdown', languages: ['md', 'markdown'], title: 'Markdown preview', hint: 'Only explicit md or markdown blocks appear here. Ordinary answers stay in the conversation.', defaultPreview: false },
} as const;

export type RichBlockKind = keyof typeof richBlockFormats;
export const richBlockKinds = Object.keys(richBlockFormats) as RichBlockKind[];

export interface RichBlock {
  id: string;
  kind: RichBlockKind;
  title: string;
  source: string;
}

export interface RichBlockMatch {
  block: RichBlock;
  /** One-based opening fence line; zero denotes a complete bare HTML document. */
  line: number;
}

export function richMessageBlocks(message: string, id = 'block'): RichBlockMatch[] {
  if (message.length > RICH_MESSAGE_LIMIT) return [];
  // Most terminal answers contain no preview. Avoid splitting and scanning every
  // line again whenever a fresh history snapshot arrives.
  if (!message.includes('```') && !message.includes('~~~') && !/^\s*(?:<!doctype\s+html\b|<html(?:\s|>))/i.test(message)) return [];
  const lines = message.replace(/\r\n?/g, '\n').split('\n');
  const document = lines.join('\n').trim();
  if (/^(?:<!doctype\s+html[^>]*>\s*)?<html(?:\s[^>]*)?>[\s\S]*<\/html>$/i.test(document)) {
    return [{ line: 0, block: { id: `${id}:html`, kind: 'html', title: richBlockFormats.html.title, source: document } }];
  }
  const matches: RichBlockMatch[] = [];
  const heading = lines.find(line => /^ {0,3}#{1,6}\s+\S/.test(line))?.replace(/^\s*#{1,6}\s+/, '').slice(0, 80);
  for (let index = 0; index < lines.length;) {
    const open = lines[index].match(/^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`~]*)[^\r\n]*$/);
    if (!open) { index++; continue; }
    let end = index + 1;
    while (end < lines.length) {
      const close = lines[end].match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
      if (close && close[1][0] === open[1][0] && close[1].length >= open[1].length) break;
      end++;
    }
    const language = open[2].toLowerCase();
    const kind = richBlockKinds.find(kind => (richBlockFormats[kind].languages as readonly string[]).includes(language));
    if (kind && end < lines.length) {
      const source = lines.slice(index + 1, end).join('\n');
      if (source.trim()) matches.push({ line: index + 1, block: { id: `${id}:${index}`, kind, title: heading ?? richBlockFormats[kind].title, source } });
    }
    // Skip entire outer fences, including demonstration and unknown formats.
    index = end + 1;
  }
  return matches;
}
