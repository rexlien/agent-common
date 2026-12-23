import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PlainMarkdownContent } from '@agent-common/ui/content';
import { buildItemLink } from '@agent-common/core/item-links';

const href = buildItemLink({ kind: 'requirement', project: '/project', id: 'req-1' })!;

describe('item links in rendered Markdown tables', () => {
  it('renders canonical labeled and bare destinations without a supplied handler', () => {
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, { content: `| ${href} | Link |\n| --- | --- |\n| [Labeled](${href}) | ${href}, |` }));
    expect(html.match(/<a href=/g)).toHaveLength(3);
    expect(html).toContain(`href="${href.replace('&', '&amp;')}"`);
    expect(html).toContain('</a>,');
  });

  it('retains a canonical mock task ID ending in a period', () => {
    const mock = buildItemLink({ kind: 'mock-task', project: '/project', id: 'mock.' })!;
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, { content: `| Link |\n| --- |\n| ${mock} |` }));
    expect(html).toContain(`href="${mock.replace('&', '&amp;')}"`);
    expect(html).toContain('id=mock.</a>');
  });

  it('links prose punctuation and protects Markdown-sensitive canonical locators', () => {
    const tricky = buildItemLink({ kind: 'requirement', project: '/Projects/~old~/www.example.com', id: 'req-1' })!;
    const mock = buildItemLink({ kind: 'mock-task', project: '/project', id: 'mock.fully.' })!;
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, { content: `| Links |\n| --- |\n| See ${tricky}. |\n| (${tricky}). |\n| (${mock}). |\n| \`${tricky}\` |` }));
    expect(html.match(/<a href=/g)).toHaveLength(3);
    expect(html.match(/href="agent-hub:/g)).toHaveLength(3);
    expect(html).toContain(`href="${mock.replace('&', '&amp;')}"`);
    expect(html).toContain(`<code>${tricky.replace('&', '&amp;')}</code>`);
    expect(html).not.toContain('<del>');
    expect(html).not.toContain('href="http://www.');
  });

  it('protects standalone www project names and keeps strong emphasis around item links', () => {
    const www = buildItemLink({ kind: 'requirement', project: 'www.example.com', id: 'req-1' })!;
    const tilde = buildItemLink({ kind: 'requirement', project: '/Projects/~old~', id: 'req-1' })!;
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, { content: `| Link |\n| --- |\n| ${www} |\n| **${tilde}** |` }));
    const renderedWww = www.replace('&', '&amp;');
    const renderedTilde = tilde.replace('&', '&amp;');
    expect(html).toContain(`<a href="${renderedWww}">${renderedWww}</a>`);
    expect(html).toContain(`<strong><a href="${renderedTilde}">${renderedTilde}</a></strong>`);
    expect(html.match(/<a href=/g)).toHaveLength(2);
  });

  it('honors underscore and strikethrough delimiter context around bare item links', () => {
    const tilde = buildItemLink({ kind: 'requirement', project: '/Projects/~old~', id: 'req-1' })!;
    const underscored = buildItemLink({ kind: 'requirement', project: '/project', id: 'req-1__' })!;
    const noCloser = buildItemLink({ kind: 'requirement', project: '/project', id: 'req-1__word' })!;
    const mock = buildItemLink({ kind: 'mock-task', project: '/project', id: 'mock_.www.example' })!;
    const rows = [
      `_See ${href}_,aside`, `__${href}__`, `**_${href}_**`, `~~${tilde}~~`, `~~See ${tilde}~~again`,
      `_${href}___`, `__${href}____`, `${underscored}.`, `_${href}\\_\\__`,
      `__${noCloser}`, `${tilde}~~again`, `${href}_&extra=1`, mock,
    ];
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, {
      content: `| Link |\n| --- |\n${rows.map(row => `| ${row} |`).join('\n')}`,
    }));
    const anchor = (uri: string) => {
      const escaped = uri.replace('&', '&amp;');
      return `<a href="${escaped}">${escaped}</a>`;
    };
    expect(html).toContain(`<td><em>See ${anchor(href)}</em>,aside</td>`);
    expect(html).toContain(`<td><strong>${anchor(href)}</strong></td>`);
    expect(html).toContain(`<td><strong><em>${anchor(href)}</em></strong></td>`);
    expect(html).toContain(`<td><del>${anchor(tilde)}</del></td>`);
    expect(html).toContain(`<td><del>See ${anchor(tilde)}</del>again</td>`);
    expect(html).toContain(`<td><em>${anchor(href)}</em>__</td>`);
    expect(html).toContain(`<td><strong>${anchor(href)}</strong>__</td>`);
    expect(html).toContain(`<td>${anchor(underscored)}.</td>`);
    expect(html).toContain(`<td><em>${anchor(underscored)}</em></td>`);
    expect(html).toContain(`<td>__${noCloser.replace('&', '&amp;')}</td>`);
    expect(html).toContain(`<td>${tilde.replace('&', '&amp;')}~~again</td>`);
    expect(html).toContain(`<td>${href.replace('&', '&amp;')}_&amp;extra=1</td>`);
    expect(html).toContain(`<td>${anchor(mock)}</td>`);
    expect(html.match(/<a href=/g)).toHaveLength(10);
  });

  it('links the exact URI before a separate native strikethrough', () => {
    const tilde = buildItemLink({ kind: 'requirement', project: '/Projects/~old~/www.example.com', id: 'req-1__' })!;
    const escaped = href.replace('&', '&amp;');
    const escapedTilde = tilde.replace('&', '&amp;');
    const anchor = `<a href="${escaped}">${escaped}</a>`;
    const tildeAnchor = `<a href="${escapedTilde}">${escapedTilde}</a>`;
    const rows = [
      [`${href}~~old~~`, `${anchor}<del>old</del>`],
      [`${href},~~old~~again`, `${anchor},<del>old</del>again`],
      [`${tilde}~old wording~!`, `${tildeAnchor}<del>old wording</del>!`],
      [`${href}~~old \`code~~\` text~~.`, `${anchor}<del>old <code>code~~</code> text</del>.`],
      [`${href}~~www.example.com ${href},~~old~~`, `${escaped}~~www.example.com ${anchor},<del>old</del>`],
    ];
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, {
      content: `| Link |\n| --- |\n${rows.map(([source]) => `| ${source} |`).join('\n')}`,
    }));
    for (const [, rendered] of rows) expect(html).toContain(`<td>${rendered}</td>`);
  });

  it('keeps unmatched or malformed tilde suffixes on a URI literal', () => {
    const escaped = href.replace('&', '&amp;');
    const rows = [
      ['~~again', '~~again'],
      ['~~www.example.com', '~~www.example.com'],
      ['~~~old~~~', '~~~old~~~'],
      ['~~old \\~~', '~~old ~~'],
      ['~~old `code~~`', '~~old <code>code~~</code>'],
    ];
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, {
      content: `| Link |\n| --- |\n${rows.map(([suffix]) => `| ${href}${suffix} |`).join('\n')}`,
    }));
    for (const [, rendered] of rows) expect(html).toContain(`<td>${escaped}${rendered}</td>`);
    expect(html).not.toContain('<a ');
  });

  it('preserves the authored destination of a shortcut reference labeled with an item URI', () => {
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, {
      content: `| Link |\n| --- |\n| [${href}] |\n\n[${href}]: https://example.com/real-reference`,
    }));
    expect(html).toContain(`href="https://example.com/real-reference"`);
    expect(html).toContain(`>${href.replace('&', '&amp;')}</a>`);
    expect(html.match(/<a href=/g)).toHaveLength(1);
  });

  it.each([
    ['_', '-aside', 'em'], ['__', '-aside', 'strong'],
    ['_', '—more', 'em'], ['_', '”', 'em'], ['_', '/more', 'em'],
  ])('keeps a matched %s run before %s outside the link', (delimiter, suffix, tag) => {
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, {
      content: `| Link |\n| --- |\n| ${delimiter}${href}${delimiter}${suffix} |`,
    }));
    const escaped = href.replace('&', '&amp;');
    expect(html).toContain(`<td><${tag}><a href="${escaped}">${escaped}</a></${tag}>${suffix}</td>`);
  });

  it('keeps hyphens in raw IDs and leaves malformed links alone after a resolved span', () => {
    const withHyphen = `${href}_-aside`;
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, {
      content: `| Link |\n| --- |\n| _Already closed_ ${withHyphen} |\n| _Already closed_ ${href}_@example.com |\n| ~~_Already closed~~ ${href}_@example.com |`,
    }));
    const escaped = withHyphen.replace('&', '&amp;');
    expect(html).toContain(`<td><em>Already closed</em> <a href="${escaped}">${escaped}</a></td>`);
    expect(html.match(/href="agent-hub:\/\//g)).toHaveLength(1);
  });

  it('leaves code, embedded text, malformed destinations and ordinary links alone', () => {
    const invalid = `${href}&extra=1`;
    const html = renderToStaticMarkup(React.createElement(PlainMarkdownContent, { content: `| Links |\n| --- |\n| \`${href}\` |\n| x${href} |\n| ${invalid} |\n| [bad](${invalid}) |\n| ${href}_@example.com |\n| [web](https://example.com/) |` }));
    expect(html).toContain(`<code>${href.replace('&', '&amp;')}</code>`);
    expect(html).not.toContain('href="agent-hub://');
    expect(html).toContain('href=""');
    expect(html).toContain('href="https://example.com/"');
  });
});
