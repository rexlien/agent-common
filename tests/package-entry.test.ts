import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import ts from 'typescript';
import { expect, test } from 'vitest';
import { getEntrySpecifier, commonRoot, sharedPackages } from './package-policy.js';

const requireFromCommon = createRequire(import.meta.url);

test.each(sharedPackages)('$name emits all and only its public entries for browser and TypeScript consumers', async ({ name, folder, entries, allowedPackages }) => {
  const sources = Object.entries(entries).map(([key, file], index) => ({
    specifier: getEntrySpecifier(name, key),
    runtime: `packages/${folder}/dist/${file}.js`,
    declaration: `packages/${folder}/dist/${file}.d.ts`,
    index,
  }));
  const result = await build({
    absWorkingDir: commonRoot,
    stdin: {
      contents: sources.map(({ specifier, index }) => `export * as entry${index} from '${specifier}';`).join('\n'),
      resolveDir: commonRoot,
    },
    platform: 'browser',
    format: 'esm',
    bundle: true,
    metafile: true,
    write: false,
  });
  const graph = result.metafile!;
  const actualInputs = Object.keys(graph.inputs);
  for (const { specifier, runtime, declaration } of sources) {
    expect(actualInputs).toContain(runtime);
    expect(realpathSync(requireFromCommon.resolve(specifier))).toBe(realpathSync(join(commonRoot, runtime)));
    const resolvedType = ts.resolveModuleName(specifier, join(commonRoot, 'src', 'package-consumer.ts'), {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    }, ts.sys).resolvedModule;
    expect(resolvedType?.resolvedFileName).toBe(realpathSync(join(commonRoot, declaration)));
  }
  expect(Object.values(graph.outputs).flatMap(output => output.imports)).toEqual([]);
  const allowedFolders = sharedPackages.filter(pkg => allowedPackages.includes(pkg.name)).map(pkg => pkg.folder);
  const sharedInputs = actualInputs.filter(path => path !== '<stdin>' && path !== '..' && !path.startsWith('../') && !path.startsWith('node_modules/'));
  expect(sharedInputs.every(path => [folder, ...allowedFolders].some(owner => path.startsWith(`packages/${owner}/dist/`)))).toBe(true);
  expect(actualInputs.filter(path => (path.startsWith('src/') || path.startsWith('../src/')) || /(?:^|\/)node_modules\/(?:electron|node-pty)(?:\/|$)/.test(path))).toEqual([]);
  if (folder !== 'ui') {
    expect(actualInputs.filter(path => /(?:^|\/)node_modules\/(?:react(?:-dom)?|@emotion|@mui)\//.test(path))).toEqual([]);
  }
}, 30_000);

test.each([
  '@agent-common/core',
  '@agent-common/core/dist/highlighting.js',
  '@agent-common/ui/src/content/index.ts',
  'agent-hub-sdk',
  'agent-hub-sdk/dist/frame.js',
])('Node and the browser bundler reject the unpublished entry %s', async (specifier) => {
  expect(() => requireFromCommon.resolve(specifier)).toThrow(expect.objectContaining({ code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' }));
  await expect(build({
    absWorkingDir: commonRoot,
    stdin: { contents: `import '${specifier}';`, resolveDir: commonRoot },
    platform: 'browser',
    bundle: true,
    logLevel: 'silent',
    write: false,
  })).rejects.toThrow(`Could not resolve "${specifier}"`);
});
