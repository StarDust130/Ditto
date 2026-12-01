import { httpUrl } from './site-url';

export function reconnectWritingTabs() {
  const connecting = new Set<number>();
  async function reconnect(tabId: number) {
    if (connecting.has(tabId)) return;
    connecting.add(tabId);
    try {
      const tab = await browser.tabs.get(tabId);
      if (!httpUrl(tab.url) || tab.discarded) return;
      const alive = await browser.tabs.sendMessage(tabId, { type: 'writing:alive' }, { frameId: 0 }).catch(() => false);
      if (alive === true) return;
      await browser.scripting.executeScript({
        target: { tabId, frameIds: [0] }, files: ['/content-scripts/writing.js'],
      });
    } catch { /* Restricted or closing tabs cannot receive a content script. */ }
    finally { connecting.delete(tabId); }
  }
  browser.tabs.onActivated.addListener(({ tabId }) => { void reconnect(tabId); });
  browser.tabs.onUpdated.addListener((tabId, change) => {
    if (change.status === 'complete') void reconnect(tabId);
  });
  // Runs again when MV3 starts a new worker, including install/update/reload.
  void browser.tabs.query({}).then(tabs => Promise.allSettled(tabs.flatMap(tab =>
    tab.id === undefined ? [] : [reconnect(tab.id)],
  ))).catch(() => {});
}
