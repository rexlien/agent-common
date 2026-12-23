export interface PluginContext {
  placementId: string;
}

export type PluginColorMode = 'light' | 'dark';

export const PLUGIN_BRIDGE_CHANNEL = 'agent-hub-plugin/v1';
export const PLUGIN_LAUNCH_PARAM = 'hubDocument';

export function pluginDocumentNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (word) => word.toString(16).padStart(8, '0')).join('');
}

export type PluginBridgeHandshake =
  | { channel: typeof PLUGIN_BRIDGE_CHANNEL; type: 'challenge'; challenge: string }
  | { channel: typeof PLUGIN_BRIDGE_CHANNEL; type: 'connect'; challenge: string; launch: string; document: string };

export type PluginBridgeRequest =
  | { type: 'call'; id: number; method: string; args: unknown[]; callback?: number }
  | { type: 'unsubscribe'; id: number }
  | { type: 'disconnect' };

export type PluginBridgeReply =
  | { type: 'ready'; document: string; context: PluginContext; methods: string[]; themeMode?: PluginColorMode }
  | { type: 'theme'; document: string; mode: PluginColorMode }
  | { type: 'result'; id: number; value: unknown }
  | { type: 'error'; id: number; message: string }
  | { type: 'event'; id: number; args: unknown[] }
  | { type: 'disconnect' };
