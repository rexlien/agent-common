import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, test } from 'vitest';
import {
  dependencyProblem, commonRoot, importProblems, packageDir, packageManifest, runtimeDependencies, sharedPackages,
} from './package-policy.js';

test.each(sharedPackages)('$name exposes only its explicit emitted entries and declares permitted dependencies', (pkg) => {
  const manifest = packageManifest(pkg);
  expect(manifest.name).toBe(pkg.name);
  expect(manifest.type).toBe('module');
  expect(manifest.files).toEqual(['dist']);
  expect(manifest.exports).toEqual(Object.fromEntries(Object.entries(pkg.entries).map(([key, file]) => [
    key, { types: `./dist/${file}.d.ts`, default: `./dist/${file}.js` },
  ])));
  expect(runtimeDependencies(manifest).flatMap(name => {
    const problem = dependencyProblem(pkg, name);
    return problem ? [`${name}: ${problem}`] : [];
  })).toEqual([]);
});

const packageFile = (name: string) => join(commonRoot, `packages/${name}/src/consumer.ts`);
const syntheticConsumer = join(commonRoot, 'consumer.ts');

test.each([
  ['reverse runtime edge', packageFile('core'), "import '@agent-common/ui';", 'forbidden package dependency'],
  ['reverse type-only edge', packageFile('core'), "export type { PluginManifest } from 'agent-hub-sdk/plugin';", 'forbidden package dependency'],
  ['reverse lazy type edge', packageFile('core'), "type Ext = import('@agent-common/ui/tree-detail').TreeDetailState;", 'forbidden package dependency'],
  ['reverse dynamic edge', packageFile('sdk'), 'void import(`@agent-common/ui`);', 'forbidden package dependency'],
  ['Node builtin', packageFile('core'), "import { readFile } from 'fs/promises';", 'desktop or Node dependency'],
  ['Node dynamic builtin', packageFile('ui'), "void import('node:fs');", 'desktop or Node dependency'],
  ['Node types', packageFile('sdk'), '/// <reference types="node" />', 'desktop or Node dependency'],
  ['desktop type', packageFile('ui'), "import type { BrowserWindow } from 'electron';", 'desktop or Node dependency'],
  ['framework in core', packageFile('core'), "import type { ReactNode } from 'react';", 'framework dependency in core'],
  ['relative Hub source', packageFile('sdk'), "import type { HubAPI } from '../../../../src/contracts/hub-api.js';", 'path crosses package boundary'],
  ['relative cross-package access', packageFile('ui'), "void import('../../core/src/file-links.js');", 'path crosses package boundary'],
  ['relative source bypass from Hub', syntheticConsumer, "import type { PluginContext } from './packages/sdk/src/bridge.js';", 'use a public package entry'],
  ['deep access from Hub', syntheticConsumer, "void import('@agent-common/ui/dist/index.js');", 'use a public package entry'],
  ['deep SDK access', syntheticConsumer, "const frame = require('agent-hub-sdk/dist/frame.js');", 'use a public package entry'],
  ['computed package import', packageFile('core'), 'void import(packageName);', 'module loads require a literal specifier'],
])('rejects %s before browser compilation', (_name, file, source, expected) => {
  expect(importProblems(file, source).join('\n')).toContain(expected);
});

test.each([
  [syntheticConsumer, "import type { PluginContext } from 'agent-hub-sdk/plugin';"],
  [packageFile('ui'), "import { parseItemLink } from '@agent-common/core/item-links';"],
  [packageFile('ui'), "type Mermaid = typeof import('mermaid'); void import('mermaid');"],
  [packageFile('sdk'), "export type { PluginContext } from './bridge.js';"],
])('allows permitted app and package imports in %s', (file, source) => {
  expect(importProblems(file, source)).toEqual([]);
});

test('Shared source and output respect the import policy', () => {
  const roots = [
    ...sharedPackages.flatMap(pkg => [join(packageDir(pkg), 'src'), join(packageDir(pkg), 'dist')]),
  ];
  const violations = roots.flatMap(root =>
    readdirSync(root, { recursive: true })
      .filter(path => /\.[cm]?[jt]sx?$/.test(path))
      .flatMap(path => {
        const file = join(root, path);
        return importProblems(file, readFileSync(file, 'utf8'))
          .map(message => `${relative(commonRoot, file)}: ${message}`);
      }),
  );
  expect(violations).toEqual([]);
});
