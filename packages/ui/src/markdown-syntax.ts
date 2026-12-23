export const markdownSyntaxColors = [
  ['.hljs-comment, .hljs-quote', 'markdown-muted'],
  ['.hljs-keyword, .hljs-selector-tag, .hljs-section', 'markdown-keyword'],
  ['.hljs-string, .hljs-regexp', 'markdown-code'],
  ['.hljs-number, .hljs-literal, .hljs-symbol', 'markdown-subheading'],
  ['.hljs-title, .hljs-title.function_, .hljs-meta, .hljs-attr, .hljs-attribute, .hljs-bullet', 'markdown-link'],
  ['.hljs-title.class_, .hljs-built_in, .hljs-type', 'markdown-type'],
  ['.hljs-variable, .hljs-template-variable', 'inherit'],
] as const;
