import { PLUGIN_BRIDGE_CHANNEL, PLUGIN_LAUNCH_PARAM, pluginDocumentNonce, type PluginBridgeHandshake } from './bridge.js';
import { openPluginClientPort, type PluginClientReady } from './client-port.js';

/** Connect the current embedded document without installing legacy globals. */
export function connectPluginFrame() {
  const launch = new URLSearchParams(window.location.search).get(PLUGIN_LAUNCH_PARAM);
  const parent = window.parent;
  if (!launch || parent === window) return;
  let client: ReturnType<typeof openPluginClientPort> | undefined;
  let resolve!: (value: PluginClientReady) => void;
  let reject!: (error: unknown) => void;
  const ready = new Promise<PluginClientReady>((accept, fail) => { resolve = accept; reject = fail; });
  void ready.catch(() => {});

  function receive(event: MessageEvent<PluginBridgeHandshake>) {
    const message = event.data;
    if (client || event.source !== parent || message?.channel !== PLUGIN_BRIDGE_CHANNEL || message.type !== 'challenge'
      || typeof message.challenge !== 'string') return;
    const document = pluginDocumentNonce();
    const { port1, port2 } = new MessageChannel();
    client = openPluginClientPort(port1, document);
    void client.ready.then(resolve, reject);
    const response: PluginBridgeHandshake = { channel: PLUGIN_BRIDGE_CHANNEL, type: 'connect', challenge: message.challenge, launch: launch!, document };
    parent.postMessage(response, '*', [port2]);
    window.removeEventListener('message', receive);
  }

  function close() {
    window.removeEventListener('message', receive);
    window.removeEventListener('pagehide', close);
    client?.close();
    reject(new Error('The plugin document closed.'));
  }

  window.addEventListener('message', receive);
  window.addEventListener('pagehide', close, { once: true });
  return { ready, close };
}
