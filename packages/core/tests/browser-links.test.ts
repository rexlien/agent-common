import { describe, expect, it } from 'vitest';
import { isHtmlFileLink } from '@agent-common/core/file-links';

describe('browser links', () => {
  it.each(['report.html', 'report.HTM', 'docs/my%20report.HTML:12:3', 'file:///tmp/report.html#L3'])('recognizes HTML files: %s', href => {
    expect(isHtmlFileLink(href)).toBe(true);
  });
  it.each([undefined, 42, 'src/code.ts', 'report.html.sh', 'javascript:report.html', 'https://example.com/report.html'])('does not treat other targets as local HTML: %s', href => {
    expect(isHtmlFileLink(href)).toBe(false);
  });
});
