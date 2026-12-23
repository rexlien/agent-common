import { describe, expect, it } from 'vitest';
import { buildItemLink, parseItemLink, type ItemLinkKind } from '@agent-common/core/item-links';

describe('Agent Hub item links', () => {
  it('round-trips all views and Markdown-sensitive project locators', () => {
    for (const kind of ['requirement', 'dashboard-requirement', 'dashboard-task', 'mock-task'] as ItemLinkKind[]) {
      const target = { kind, project: '/projects/a (draft)/é', id: 'task-1' };
      const href = buildItemLink(target)!;
      expect(href).toContain('%28draft%29');
      expect(href).not.toMatch(/[()\s]/);
      expect(parseItemLink(href)).toEqual(target);
    }
  });
  it('rejects noncanonical, privileged, unknown and malformed destinations', () => {
    const valid = buildItemLink({ kind: 'requirement', project: '/project', id: 'item' })!;
    for (const href of [valid + '&extra=1', valid + '#fragment', valid.replace('item/requirement', 'item/other'), valid.replace('item/', 'user@item/'), valid.replace('agent-hub:', 'https:'), valid.replace('%2F', '%2f'), valid.replace('id=item', 'id=../other'), valid.replace('project=%2Fproject', 'project=%00')]) expect(parseItemLink(href)).toBeUndefined();
    expect(buildItemLink({ kind: 'mock-task', project: '/project', id: '../other' })).toBeUndefined();
    expect(buildItemLink({ kind: 'requirement', project: '\ud800', id: 'item' })).toBeUndefined();
  });
});
