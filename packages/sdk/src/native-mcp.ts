import type { PluginStorageRequest } from './storage.js';

export const PLUGIN_MCP_VERSION = 1;

export interface PluginCaller {
  project: string;
  provider: 'claude' | 'codex';
  session_id: string;
}

export interface PluginMcpInitialize {
  version: typeof PLUGIN_MCP_VERSION;
  installationId: string;
  key: string;
}

export interface PluginMcpCall {
  name: string;
  arguments: Record<string, unknown>;
  caller?: PluginCaller;
  _meta?: { progressToken?: string | number };
}

export interface PluginMcpProgress {
  progress: number;
  message?: string;
}

export type PluginMcpRpcId = string | number;
export type PluginMcpHubCall = Pick<PluginMcpCall, 'name' | 'arguments' | 'caller'>;

export type PluginMcpProcessRequest =
  | { jsonrpc: '2.0'; id: number; method: 'initialize'; params: PluginMcpInitialize }
  | { jsonrpc: '2.0'; id: number; method: 'tools/call'; params: PluginMcpCall };

export type PluginMcpReverseRequest =
  | { jsonrpc: '2.0'; id: PluginMcpRpcId; method: 'hub/call'; params: PluginMcpHubCall }
  | { jsonrpc: '2.0'; id: PluginMcpRpcId; method: 'storage/request'; params: PluginStorageRequest };

export type PluginMcpNotification =
  | { jsonrpc: '2.0'; method: '$/progress'; params: PluginMcpProgress & { id: number } }
  | { jsonrpc: '2.0'; method: '$/cancelRequest'; params: { id: PluginMcpRpcId } };
