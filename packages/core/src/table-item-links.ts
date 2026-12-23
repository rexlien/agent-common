import { findItemLinks } from './item-link-text.js';

type MarkdownNode = { type: string; value?: string; url?: string; children?: MarkdownNode[] };

/** GFM does not autolink custom schemes. Link only canonical item URIs in table text. */
export function tableItemLinks() {
  return (tree: MarkdownNode) => {
    function visit(node: MarkdownNode, inCell = false) {
      if (!node.children || node.type === 'link' || node.type === 'linkReference') return;
      const cell = inCell || node.type === 'tableCell';
      node.children = node.children.flatMap(child => {
        if (!cell || child.type !== 'text' || !child.value) { visit(child, cell); return [child]; }
        const value = child.value;
        const parts: MarkdownNode[] = [];
        let offset = 0;
        for (const { start, href } of findItemLinks(value)) {
          if (start > offset) parts.push({ type: 'text', value: value.slice(offset, start) });
          parts.push({ type: 'link', url: href, children: [{ type: 'text', value: href }] });
          offset = start + href.length;
        }
        if (!parts.length) return [child];
        if (offset < value.length) parts.push({ type: 'text', value: value.slice(offset) });
        return parts;
      });
    }
    visit(tree);
  };
}
