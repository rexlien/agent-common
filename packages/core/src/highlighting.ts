import hljs from 'highlight.js/lib/common';

const languageAliases: Record<string, string> = {
  cjs: 'javascript', html: 'xml', js: 'javascript', jsonc: 'json', jsx: 'javascript',
  mjs: 'javascript', sh: 'bash', shell: 'bash', svg: 'xml', ts: 'typescript',
  tsx: 'typescript', yml: 'yaml', zsh: 'bash', toml: 'ini',
};

export function getHighlightLanguage(language: string): string | undefined {
  const lower = language.toLowerCase();
  const normalized = languageAliases[lower] ?? lower;
  return hljs.getLanguage(normalized) ? normalized : undefined;
}

// Large logs stay selectable as plain code without running expensive grammars.
export function highlightCode(value: string, language?: string): string | undefined {
  if (value.length > 16 * 1024) return;
  const normalized = language && getHighlightLanguage(language);
  if (normalized) {
    return hljs.highlight(value, { language: normalized, ignoreIllegals: true }).value;
  }
  if (value.length <= 2 * 1024) return hljs.highlightAuto(value).value;
}
