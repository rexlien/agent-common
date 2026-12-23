export const PLUGIN_STORAGE_KINDS = ['files', 'kv', 'sqlite'] as const;
export type PluginStorageKind = typeof PLUGIN_STORAGE_KINDS[number];

export type PluginStorageJson = null | boolean | number | string | PluginStorageJson[] | { [key: string]: PluginStorageJson };
export type PluginStorageSqlParameter = null | number | string;
export type PluginStorageSqlValue = PluginStorageSqlParameter | { integer: string } | { base64: string };

export type PluginStorageRequest =
  | { kind: 'files'; operation: 'read' | 'delete'; path: string }
  | { kind: 'files'; operation: 'list'; path?: string }
  | { kind: 'files'; operation: 'write'; path: string; data: string }
  | { kind: 'kv'; operation: 'get' | 'delete'; key: string }
  | { kind: 'kv'; operation: 'set'; key: string; value: PluginStorageJson }
  | { kind: 'sqlite'; operation: 'query' | 'execute'; sql: string; params?: PluginStorageSqlParameter[] };

export type PluginStorageResponse =
  | { data: string }
  | { written: true }
  | { entries: { name: string; kind: 'file' | 'directory' }[] }
  | { deleted: boolean }
  | { found: false }
  | { found: true; value: PluginStorageJson }
  | { stored: true }
  | { rows: Record<string, PluginStorageSqlValue>[] }
  | { changes: number; lastInsertRowid: number | string };
