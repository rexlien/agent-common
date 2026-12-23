import { describe, expect, it } from 'vitest';
import { richMessageBlocks, RICH_MESSAGE_LIMIT } from '@agent-common/core/rich-blocks';

describe('shared rich blocks', () => {
  it.each([
    '```html\n<h1>Streaming',
    '```mermaid\nflowchart LR\nA --> B',
    '````text\n```html\n<h1>Demonstration</h1>\n```\n````',
    '```ts\nconst enabled = true;\n```',
    '# An ordinary answer\n\n**Bold** and a list:\n\n- First\n- Second',
    '```markdown\n \n```',
    '> ```mermaid\n> flowchart LR\n> A --> B\n> ```',
  ])('excludes ordinary, nested, or unfinished content from parser results: %s', message => {
    expect(richMessageBlocks(message)).toEqual([]);
  });

  it.each([
    '<!DOCTYPE html>\n<html><body><h1>Guide</h1></body></html>',
    ' \r\n<HTML lang="en"><BODY><h1>Guide</h1></BODY></HTML> \r\n',
  ])('recognizes complete bare HTML documents in parser results: %s', message => {
    const source = message.replace(/\r\n?/g, '\n').trim();
    expect(richMessageBlocks(message)).toEqual([{ line: 0, block: { id: 'block:html', kind: 'html', title: 'HTML preview', source } }]);
    expect(richMessageBlocks('<h1>Unmarked fragment</h1>')).toEqual([]);
  });

  it('preserves source whitespace and normalized line positions with CRLF', () => {
    const message = 'Before\r\n\r\n```html\r\n  <div>\r\n    content\r\n  </div>\r\n```';
    expect(richMessageBlocks(message)[0]).toMatchObject({ line: 3, block: { source: '  <div>\n    content\n  </div>' } });
  });

  it('excludes large messages from rich parser results', () => {
    const message = '```html\n' + 'x'.repeat(RICH_MESSAGE_LIMIT) + '\n```';
    expect(richMessageBlocks(message)).toEqual([]);
  });
});
