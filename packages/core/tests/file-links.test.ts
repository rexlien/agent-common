import { describe, expect, it } from 'vitest';
import { parseLocalFileLink } from '@agent-common/core/file-links';

describe('local file links', () => {
  it.each([
    ['/tmp/code.ts:12:3', { path: '/tmp/code.ts', line: 12, column: 3 }],
    ['src/code.ts#L12', { path: 'src/code.ts', line: 12 }],
    ['src/code.ts#L12C3', { path: 'src/code.ts', line: 12, column: 3 }],
    ['src/code.ts#L12-L20', { path: 'src/code.ts', line: 12 }],
    ['file:///tmp/my%20file.ts:12', { path: '/tmp/my file.ts', line: 12 }],
    ['file://localhost/tmp/code.ts#L12', { path: '/tmp/code.ts', line: 12 }],
    ['C:\\project\\code.ts:12:3', { path: 'C:\\project\\code.ts', line: 12, column: 3 }],
    ['file:///C:/project/code.ts', { path: 'C:/project/code.ts' }],
    ['./README.md', { path: './README.md' }],
    ['docs/my%20file.md', { path: 'docs/my file.md' }],
  ])('parses %s', (href, expected) => { expect(parseLocalFileLink(href)).toEqual(expected); });

  it.each(['', '#section', 'https://example.com/code.ts', 'mailto:test@example.com', 'javascript:alert(1)', 'data:text/html,test', '//example.com/code.ts', 'file://remote/tmp/code.ts', '\\\\remote\\code.ts', '/tmp/x%00.ts', '/tmp/%E0', '/tmp/x.ts:0', '/tmp/x.ts:1:0', '/tmp/x.ts#L999999999999999999999'])('rejects %s', href => {
    expect(parseLocalFileLink(href)).toBeUndefined();
  });
});

