import { build } from 'esbuild';
import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const entry = 'docs/ui-specs/list-detail-page/fixture.tsx';

export async function buildFixture() {
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    jsx: 'automatic',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    legalComments: 'inline',
    metafile: true,
    write: false,
  });
  const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ListDetailPage fixture</title>
</head>
<body>
<div id="root"></div>
<script>${script}</script>
</body>
</html>
`;
  return { html, inputs: Object.keys(result.metafile.inputs).sort() };
}

const invocation = process.argv[1] && await realpath(process.argv[1]).catch(() => undefined);
if (invocation && pathToFileURL(invocation).href === import.meta.url) {
  const { html } = await buildFixture();
  const directory = resolve(root, 'dist/list-detail-page');
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, 'index.html'), html);
  console.log('dist/list-detail-page/index.html');
}
