import React, { useMemo } from 'react';
import { highlightCode } from '@agent-common/core/highlighting';

export const syntaxHighlightSx = {
  '& .hljs': { display: 'block', color: 'text.primary' },
  '& .hljs-comment, & .hljs-quote': { color: 'text.tertiary', fontStyle: 'italic' },
  '& .hljs-keyword, & .hljs-selector-tag, & .hljs-section': { color: 'primary.softColor' },
  '& .hljs-string, & .hljs-attr, & .hljs-template-variable': { color: 'success.softColor' },
  '& .hljs-number, & .hljs-literal, & .hljs-attribute': { color: 'warning.softColor' },
  '& .hljs-title, & .hljs-title.function_, & .hljs-title.class_': { color: 'primary.softColor' },
  '& .hljs-built_in, & .hljs-type, & .hljs-variable': { color: 'danger.softColor' },
  '& .hljs-meta, & .hljs-symbol, & .hljs-bullet': { color: 'primary.softColor' },
};

export function SyntaxHighlightedCode({ value, language, enabled = true }: { value: string; language?: string; enabled?: boolean }) {
  const highlighted = useMemo(() => enabled ? highlightCode(value, language) : undefined, [value, language, enabled]);
  const className = ['hljs', language && `language-${language}`].filter(Boolean).join(' ');
  return highlighted === undefined ? <code className={className}>{value}</code>
    : <code className={className} dangerouslySetInnerHTML={{ __html: highlighted }} />;
}
