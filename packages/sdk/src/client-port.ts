import type { PluginBridgeReply, PluginBridgeRequest, PluginColorMode, PluginContext } from './bridge.js';

export type PluginApi = Record<string, (...args: unknown[]) => Promise<unknown> | (() => void)>;
export interface PluginClientReady {
  context: PluginContext;
  api: PluginApi;
  getThemeMode(): PluginColorMode | undefined;
  subscribeTheme(listener: (mode: PluginColorMode) => void): () => void;
}

type Pending = { resolve(value: unknown): void; reject(error: Error): void };

export function openPluginClientPort(port: MessagePort, document: string) {
  const pending = new Map<number, Pending>();
  const callbacks = new Map<number, (...args: unknown[]) => void>();
  let sequence = 0;
  let closed = false;
  let initialized = false;
  let themeMode: PluginColorMode | undefined;
  const themeListeners = new Set<(mode: PluginColorMode) => void>();
  let acceptReady!: (value: PluginClientReady) => void;
  let rejectReady!: (error: Error) => void;
  const ready = new Promise<PluginClientReady>((resolve, reject) => {
    acceptReady = resolve;
    rejectReady = reject;
  });
  void ready.catch(() => {});
  const send = (message: PluginBridgeRequest) => port.postMessage(message);

  const getThemeMode = () => themeMode;
  function subscribeTheme(listener: (mode: PluginColorMode) => void) {
    if (!closed) themeListeners.add(listener);
    return () => { themeListeners.delete(listener); };
  }

  function updateTheme(mode: unknown) {
    if ((mode !== 'light' && mode !== 'dark') || mode === themeMode) return;
    themeMode = mode;
    for (const listener of [...themeListeners]) {
      if (!themeListeners.has(listener)) continue;
      try { listener(mode); } catch (error) { console.error('Plugin theme subscription failed:', error); }
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    send({ type: 'disconnect' });
    port.onmessage = null;
    port.onmessageerror = null;
    port.close();
    const error = new Error('The Plugin Hub API connection closed.');
    rejectReady(error);
    for (const request of pending.values()) request.reject(error);
    pending.clear();
    callbacks.clear();
    themeListeners.clear();
  }

  function invoke(method: string, args: unknown[]) {
    if (closed) return Promise.reject(new Error('The Plugin Hub API connection closed.'));
    const id = ++sequence;
    const callback = args.findIndex((arg) => typeof arg === 'function');
    if (callback < 0) return new Promise<unknown>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      try { send({ type: 'call', id, method, args }); } catch (error) {
        pending.delete(id);
        reject(error);
      }
    });
    const receive = args[callback] as (...args: unknown[]) => void;
    args[callback] = null;
    if (args.some((arg) => typeof arg === 'function')) throw new Error('The plugin bridge supports one callback per call.');
    callbacks.set(id, receive);
    try { send({ type: 'call', id, method, args, callback }); } catch (error) {
      callbacks.delete(id);
      throw error;
    }
    return () => {
      if (callbacks.delete(id) && !closed) send({ type: 'unsubscribe', id });
    };
  }

  port.onmessage = ({ data }: MessageEvent<PluginBridgeReply>) => {
    if (closed) return;
    if (data?.type === 'disconnect') { close(); return; }
    if (data?.type === 'ready' && !initialized && data.document === document) {
      const api: PluginApi = Object.create(null);
      for (const method of data.methods) api[method] = (...args) => invoke(method, args);
      initialized = true;
      updateTheme(data.themeMode);
      acceptReady({ context: data.context, api: Object.freeze(api), getThemeMode, subscribeTheme });
    } else if (data?.type === 'theme' && initialized && data.document === document) {
      updateTheme(data.mode);
    } else if (data?.type === 'event') {
      callbacks.get(data.id)?.(...data.args);
    } else if (data?.type === 'result' || data?.type === 'error') {
      const request = pending.get(data.id);
      pending.delete(data.id);
      if (data.type === 'result') request?.resolve(data.value);
      else if (request) request.reject(new Error(data.message));
      else if (callbacks.delete(data.id)) console.error('Hub API subscription failed:', data.message);
    }
  };
  port.onmessageerror = close;
  return { ready, close };
}
