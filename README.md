# Agent Common

Agent Common contains the browser-safe packages used by Agent Hub and plugin or UI consumers.

| Package | Public entry points |
| --- | --- |
| `@agent-common/core` | `/item-links`, `/file-links`, `/markdown-links`, `/rich-blocks`, `/highlighting` |
| `@agent-common/ui` | root, `/markdown-syntax`, `/page-ui-state`, `/tree-detail`, `/content`, `/markdown-colors`, `/theme` |
| `agent-hub-sdk` | `/plugin` |

Each entry resolves to emitted ESM and TypeScript declarations. Use the public entries for all imports across packages. Both UI and SDK may consume Core. Core contains framework-free behavior with an existing external consumer. UI owns shared components, presentation contracts, and semantic theme tokens. The `common-skills` UI rules guide those implementations at development time. The SDK exposes the manifest, contribution, bridge, and storage and MCP wire contracts used by plugin authors, together with the browser client.

Hub supplies app-specific state, feature policy, native file and browser operations, and transport adapters. Hub also owns plugin installation, the host side of the bridge and iframe lifecycle. Plugin consumers supply their own compatible React, React DOM, Joy and Emotion peers. Hub uses React 19.2.8 and Joy 5.0.0-beta.52. The separate test plugin exercises React 18.3.1 and Joy 5.0.0-beta.51.

```ts
import { parseItemLink } from '@agent-common/core/item-links';
import { ListDetailPagination } from '@agent-common/ui';
import { createSharedTheme } from '@agent-common/ui/theme';
import { connectPluginFrame, type PluginManifest } from 'agent-hub-sdk/plugin';
```

Try the standalone [ListDetailPage browser fixture](docs/ui-specs/list-detail-page/)
to inspect split and layered navigation, resizing, and focus behavior with
the public UI and theme entries.

From a standalone Agent Common checkout, install its own lockfile and run the package or workspace tests. The UI test command builds Core first; the workspace command builds all packages before checking public entries and the graph.

```sh
pnpm install --frozen-lockfile
pnpm --dir packages/core test
pnpm --dir packages/ui test
pnpm --dir packages/sdk test
pnpm test
```

Package tests live under each package’s `tests/`; graph and public-entry checks live under `tests/`. They need no Hub source, preload, Electron or IPC. Hub retains tests for its native and runtime adapters, peer resolution, smoke fixtures and visual checks. The moved coverage came from Hub `tests/item-links`, `tests/files` (file and HTML-link predicates, highlighting), `tests/rich-content` (parser assertions), `tests/list-detail`, `tests/plugins/bridge.test.ts` (client-only case), and `tests/agent-common` (shared policy and entry cases). Rendering, plugin host and native cases remain in Hub.

From the Agent Hub checkout containing this submodule, use the Hub workspace lockfile to build and verify the packages.

```sh
pnpm install --frozen-lockfile
pnpm run build:packages
pnpm test
```

Pack the emitted artifacts locally into an empty directory. The UI tarball uses the packaged Core version through the public export map.

```sh
package_tarballs="$(mktemp -d)"
pnpm --dir agent-common/packages/core pack --pack-destination "$package_tarballs"
pnpm --dir agent-common/packages/ui pack --pack-destination "$package_tarballs"
pnpm --dir agent-common/packages/sdk pack --pack-destination "$package_tarballs"
```

In a separate consumer, install the local tarballs together with any UI peers. The Hub test plugin's `tests/fixtures/plugins/test-plugin/build.mjs` command does this in a fresh directory, then typechecks and bundles the standalone iframe.

## License

MIT. See [LICENSE](LICENSE).
