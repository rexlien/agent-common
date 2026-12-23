// Shared semantic roles for Joy Markdown surfaces and the isolated file editor.
export const markdownColorTokens = {
  'markdown-accent': 'primary-softColor',
  'markdown-tint': 'primary-softBg',
  'markdown-border': 'text-tertiary',
  'markdown-muted': 'text-secondary',
  'markdown-emphasis': 'markdown-emphasis',
  'markdown-subheading': 'markdown-subheading',
  'markdown-code': 'markdown-code',
  'markdown-quote': 'markdown-quote',
  'markdown-link': 'markdown-link',
  'markdown-keyword': 'markdown-keyword',
  'markdown-type': 'markdown-type',
} as const;

export const markdownColorSx = Object.fromEntries(
  Object.entries(markdownColorTokens).map(([name, token]) => [`--${name}`, `var(--joy-palette-${token})`]),
);
