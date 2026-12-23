import type { PLUGIN_MCP_VERSION } from './native-mcp.js';
import type { PluginStorageKind } from './storage.js';

export interface PluginManifestEntry {
  placement: string;
  label: string;
  entry: string;
}

export interface PluginMcpToolInput {
  name: string;
  description: string;
  inputSchema: Readonly<Record<string, unknown>>;
}

export interface PluginMcpManifest {
  version: typeof PLUGIN_MCP_VERSION;
  key: string;
  process: { command: string; args?: readonly string[] };
  callerContext?: boolean;
  tools: readonly PluginMcpToolInput[];
}

export interface PluginManifest {
  name?: string;
  ui?: readonly PluginManifestEntry[];
  mcp?: PluginMcpManifest;
  storage?: readonly PluginStorageKind[];
  skillsDir?: string;
  personasDir?: string;
}
