import { describe, expect, it } from 'vitest';
import { buildFixture } from '../docs/ui-specs/list-detail-page/build.mjs';

describe('standalone ListDetailPage fixture', () => {
  it('bundles browser code and the theme through public package entries', async () => {
    const { html, inputs } = await buildFixture();
    expect(html).toContain('<title>ListDetailPage fixture</title>');
    expect(html).toContain('sample-records');
    expect(html).not.toMatch(/<(?:script|link)[^>]+(?:src|href)=/i);
    expect(inputs).toContain('packages/ui/dist/index.js');
    expect(inputs).toContain('packages/ui/dist/theme.js');
    expect(inputs).toContain('packages/ui/dist/list-detail/ListDetailPage.js');
    expect(inputs.every(path => !path.startsWith('../') && !path.includes('common-skills/'))).toBe(true);
  });
});
