export interface LocalFileLink {
  path: string;
  line?: number;
  column?: number;
  fragment?: string;
}

export function isMarkdownPath(path: string): boolean {
  return /\.(md|markdown)$/i.test(path);
}

export function parseWebLink(href: unknown): string | undefined {
  if (typeof href !== 'string' || !/^https?:\/\/[^\s]+$/i.test(href) || /[\u0000-\u001f\u007f]/.test(href)) return;
  try {
    const url = new URL(href);
    if (url.hostname) return url.href;
  } catch { /* Invalid URLs are not navigable. */ }
}

export function isHtmlFileLink(href: unknown): href is string {
  return typeof href === 'string' && /\.html?$/i.test(parseLocalFileLink(href)?.path ?? '');
}

// Shared by Markdown link rendering and the native file reader.
export function parseLocalFileLink(href: string): LocalFileLink | undefined {
  if (!href || /[\u0000-\u001f\u007f]/.test(href) || href.startsWith('#') || href.startsWith('//')) return;
  let path = href;
  let line: number | undefined;
  let column: number | undefined;
  let fragment: string | undefined;
  const hash = path.indexOf('#');
  if (hash !== -1) {
    const value = path.slice(hash + 1);
    const location = /^L?(\d+)(?:C(\d+))?(?:-L?\d+)?$/i.exec(value);
    if (location) {
      line = Number(location[1]);
      column = location[2] ? Number(location[2]) : undefined;
    } else {
      try { fragment = decodeURIComponent(value); } catch { return; }
      if (!/^[\p{L}\p{M}\p{N}_-]+$/u.test(fragment)) return;
    }
    path = path.slice(0, hash);
  }
  const position = path.match(/:(\d+)(?::(\d+))?$/);
  if (position) {
    line ??= Number(position[1]);
    column ??= position[2] ? Number(position[2]) : undefined;
    path = path.slice(0, position.index);
  }
  if (/^file:/i.test(path)) {
    try {
      const url = new URL(path);
      if (url.hostname && url.hostname !== 'localhost') return;
      if (url.search || url.hash || /%2f|%5c/i.test(url.pathname)) return;
      path = decodeURIComponent(url.pathname);
      if (/^\/[a-z]:\//i.test(path)) path = path.slice(1);
    } catch { return; }
  } else {
    if (/^[a-z][a-z\d+.-]*:/i.test(path) && !/^[a-z]:[\\/]/i.test(path)) return;
    if (path.includes('?') || path.includes('#')) return;
    try { path = decodeURIComponent(path); } catch { return; }
  }
  if (!path || /[\u0000-\u001f\u007f]/.test(path) || path.startsWith('\\\\') || path.startsWith('//')) return;
  if (fragment && (!isMarkdownPath(path) || line !== undefined)) return;
  if (line !== undefined && (!Number.isSafeInteger(line) || line < 1)) return;
  if (column !== undefined && (!Number.isSafeInteger(column) || column < 1)) return;
  return { path, ...(line !== undefined ? { line } : {}), ...(column !== undefined ? { column } : {}), ...(fragment ? { fragment } : {}) };
}
