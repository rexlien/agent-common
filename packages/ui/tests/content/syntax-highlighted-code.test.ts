import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import hljs from 'highlight.js/lib/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SyntaxHighlightedCode } from '@agent-common/ui/content';

afterEach(() => vi.restoreAllMocks());

describe('syntax highlighting work limits', () => {
  it.each([
    { value: '<unsafe>\n' + 'x'.repeat(17 * 1024), language: 'ts' },
    { value: '<unsafe>\n' + 'x'.repeat(3 * 1024) },
    { value: '<unsafe>\n' + 'x'.repeat(3 * 1024), language: 'unknown' },
    { value: '<unsafe>small output', language: 'ts', enabled: false },
  ])('skips expensive grammar work and retains the full escaped text: $language / $enabled', props => {
    const highlight = vi.spyOn(hljs, 'highlight');
    const auto = vi.spyOn(hljs, 'highlightAuto');
    const markup = renderToStaticMarkup(React.createElement(SyntaxHighlightedCode, props));
    expect(highlight).not.toHaveBeenCalled();
    expect(auto).not.toHaveBeenCalled();
    expect(markup).toContain('&lt;unsafe&gt;');
    expect(markup).toContain(props.value.slice('<unsafe>'.length));
    expect(markup).not.toContain('<unsafe>');
  });

  it('highlights expanded short code and auto-detects only short unknown-language blocks', () => {
    const highlight = vi.spyOn(hljs, 'highlight');
    const auto = vi.spyOn(hljs, 'highlightAuto');
    const explicit = renderToStaticMarkup(React.createElement(SyntaxHighlightedCode, { value: 'const enabled = true;', language: 'ts', enabled: true }));
    expect(highlight).toHaveBeenCalledWith('const enabled = true;', expect.objectContaining({ language: 'typescript' }));
    expect(auto).not.toHaveBeenCalled();
    expect(explicit).toContain('hljs-keyword');
    renderToStaticMarkup(React.createElement(SyntaxHighlightedCode, { value: '{"ok":true}' }));
    expect(auto).toHaveBeenCalledExactlyOnceWith('{"ok":true}');
  });
});
