import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const commonRoot = fileURLToPath(new URL('../', import.meta.url));
const packagesRoot = join(commonRoot, 'packages');

interface SharedPackage {
  name: string;
  folder: string;
  entries: Record<string, string>;
  allowedPackages: string[];
}

export const sharedPackages: SharedPackage[] = [
  {
    name: '@agent-common/core',
    folder: 'core',
    entries: {
      './item-links': 'item-links',
      './file-links': 'file-links',
      './markdown-links': 'markdown-links',
      './rich-blocks': 'rich-blocks',
      './highlighting': 'highlighting',
    },
    allowedPackages: [],
  },
  {
    name: '@agent-common/ui',
    folder: 'ui',
    entries: {
      '.': 'index',
      './markdown-syntax': 'markdown-syntax',
      './page-ui-state': 'page-ui-state',
      './tree-detail': 'tree-detail/index',
      './content': 'content/index',
      './markdown-colors': 'content/markdown-colors',
      './theme': 'theme',
    },
    allowedPackages: ['@agent-common/core'],
  },
  {
    name: 'agent-hub-sdk',
    folder: 'sdk',
    entries: { './plugin': 'plugin' },
    allowedPackages: ['@agent-common/core'],
  },
];

export interface Manifest {
  name: string;
  type: string;
  files: string[];
  exports: Record<string, { types: string; default: string }>;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

export const packageDir = (pkg: SharedPackage) => join(packagesRoot, pkg.folder);
export const getEntrySpecifier = (name: string, key: string) => key === '.' ? name : name + key.slice(1);

const manifests = new Map(sharedPackages.map(pkg => [
  pkg.name, JSON.parse(readFileSync(join(packageDir(pkg), 'package.json'), 'utf8')) as Manifest,
]));

export const packageManifest = (pkg: SharedPackage) => manifests.get(pkg.name)!;
export function runtimeDependencies(manifest: Manifest) {
  return Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies, ...manifest.peerDependencies });
}

function isWithin(root: string, path: string) {
  const subpath = relative(root, path);
  return !isAbsolute(subpath) && subpath !== '..' && !subpath.startsWith(`..${sep}`);
}

function dependencyName(specifier: string) {
  return specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
}

const isDesktopDependency = (name: string) =>
  name === '@types/node' || name === 'node-pty' || name === 'electron' || name.startsWith('@electron/') || name.startsWith('electron-');
const isReactDependency = (name: string) =>
  /^(?:react(?:-|$)|@types\/react(?:-|$)|@mui\/|@emotion\/)/.test(name);

export function dependencyProblem(pkg: SharedPackage, specifier: string) {
  const name = dependencyName(specifier);
  if (isBuiltin(specifier) || specifier.startsWith('node:') || isDesktopDependency(name)) {
    return 'desktop or Node dependency';
  }
  if (pkg.folder === 'core' && isReactDependency(name)) return 'framework dependency in core';
  const target = sharedPackages.find(entry => entry.name === name);
  if (target && target !== pkg && !pkg.allowedPackages.includes(name)) return 'forbidden package dependency';
  return undefined;
}

function importProblem(file: string, specifier: string, pkg: SharedPackage | undefined) {
  const fileReference = specifier.startsWith('file:') || specifier.startsWith('./') ||
    specifier.startsWith('../') || isAbsolute(specifier);
  if (fileReference) {
    const target = specifier.startsWith('file:') ? fileURLToPath(specifier) : resolve(dirname(file), specifier);
    if (!pkg) return isWithin(packagesRoot, target) ? 'use a public package entry' : undefined;
    const sourceArea = isWithin(join(packageDir(pkg), 'src'), file) ? 'src' : 'dist';
    return isWithin(join(packageDir(pkg), sourceArea), target) ? undefined : 'path crosses package boundary';
  }

  if (specifier === 'agent-common' || specifier.startsWith('agent-common/')) return 'use a public package entry';
  const name = dependencyName(specifier);
  const target = sharedPackages.find(entry => entry.name === name);
  if (target && !Object.keys(target.entries).some(key => getEntrySpecifier(name, key) === specifier)) {
    return 'use a public package entry';
  }
  if (!pkg) return undefined;
  return dependencyProblem(pkg, specifier) ?? (
    target === pkg || runtimeDependencies(packageManifest(pkg)).includes(name)
      ? undefined : 'undeclared package dependency'
  );
}

function hasComputedModuleLoad(file: string, source: string) {
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false);
  function visit(node: ts.Node): boolean {
    if (ts.isCallExpression(node)) {
      const { expression, arguments: args } = node;
      const loadsModule = expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(expression) && expression.text === 'require');
      if (loadsModule && (!args[0] || !ts.isStringLiteralLike(args[0]))) return true;
    }
    return ts.forEachChild(node, child => visit(child) || undefined) ?? false;
  }
  return visit(parsed);
}

export function importProblems(file: string, source: string) {
  const pkg = sharedPackages.find(entry => isWithin(packageDir(entry), file));
  const { importedFiles, referencedFiles, typeReferenceDirectives } = ts.preProcessFile(source, true, true);
  const violations = [...importedFiles, ...referencedFiles].flatMap(({ fileName }) => {
    const problem = importProblem(file, fileName, pkg);
    return problem ? [`${fileName}: ${problem}`] : [];
  });
  if (pkg) {
    for (const { fileName } of typeReferenceDirectives) {
      const problem = importProblem(file, `@types/${fileName}`, pkg);
      if (problem) violations.push(`${fileName}: ${problem}`);
    }
    if (hasComputedModuleLoad(file, source)) violations.push('module loads require a literal specifier');
  }
  return violations;
}
