import { parseItemLink } from './item-links.js';

/** Find canonical item URIs in plain text without linking an embedded identifier. */
export function findItemLinks(value: string): Array<{ start: number; href: string }> {
  const links: Array<{ start: number; href: string }> = [];
  for (const match of value.matchAll(/agent-hub:\/\/[^\s<>]+/g)) {
    const start = match.index!;
    if (start > 0 && /[A-Za-z0-9_]/.test(value[start - 1])) continue;
    const candidate = match[0];
    if (parseItemLink(candidate)) { links.push({ start, href: candidate }); continue; }
    const suffix = /[.,;:!?\])}]+$/.exec(candidate)?.[0];
    if (!suffix) continue;
    // Preserve periods before closing prose punctuation when they form a valid ID.
    const prefix = candidate.slice(0, -suffix.length) + (suffix.match(/^\.+/)?.[0] ?? '');
    if (prefix !== candidate && parseItemLink(prefix)) { links.push({ start, href: prefix }); continue; }
    const withoutPeriods = prefix.replace(/\.+$/, '');
    if (withoutPeriods !== prefix && parseItemLink(withoutPeriods)) links.push({ start, href: withoutPeriods });
  }
  return links;
}
