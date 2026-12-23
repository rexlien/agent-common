import { describe, expect, it, vi } from 'vitest';
import { openPluginClientPort } from 'agent-hub-sdk/plugin';

const context = { placementId: 'settings-tab' };
const document = 'one-document';

describe('plugin document color mode', () => {
  it('ignores mismatched and pre-ready modes and accepts a peer with no initial mode', async () => {
    const { port1, port2 } = new MessageChannel();
    const client = openPluginClientPort(port2, document);
    try {
      port1.postMessage({ type: 'theme', document, mode: 'light' });
      port1.postMessage({ type: 'ready', document: 'old', context, methods: [], themeMode: 'dark' });
      port1.postMessage({ type: 'ready', document, context, methods: [] });
      const { getThemeMode, subscribeTheme } = await client.ready;
      expect(getThemeMode()).toBeUndefined();
      const seen = vi.fn();
      subscribeTheme(seen);
      port1.postMessage({ type: 'theme', document: 'old', mode: 'dark' });
      port1.postMessage({ type: 'theme', document, mode: 'system' });
      port1.postMessage({ type: 'theme', document, mode: 'light' });
      await vi.waitFor(() => expect(seen).toHaveBeenCalledExactlyOnceWith('light'));
    } finally { client.close(); port1.close(); }
  });
});
