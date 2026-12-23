import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
    const externalSources = inputs.filter(path => path.startsWith('../') && !/^(?:\.\.\/)+node_modules\//.test(path));
    expect(externalSources).toEqual([]);
    expect(inputs.filter(path => /(?:^|\/)(?:common-skills|electron|node-pty)(?:@|\/)/.test(path))).toEqual([]);
  });
  it('runs as a CLI when the invocation path contains a symlink', () => {
    const directory = mkdtempSync(join(tmpdir(), 'list-detail-cli-'));
    try {
      const target = fileURLToPath(new URL('../docs/ui-specs/list-detail-page/', import.meta.url));
      const alias = join(directory, 'fixture');
      symlinkSync(target, alias, process.platform === 'win32' ? 'junction' : 'dir');
      const result = execFileSync(process.execPath, [join(alias, 'build.mjs')], { encoding: 'utf8' });
      expect(result.trim()).toBe('dist/list-detail-page/index.html');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
