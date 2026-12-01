import { z } from 'zod';
import { MAX_DRAFT, MODELS, WRITING_PORT, WRITING_SETTINGS_KEY as SETTINGS, type Revision } from '../features/writing/contract';
import { correctGrammar } from '../features/writing/groq';
import { readAppearance } from './appearance';
import { hostPattern, httpUrl } from './site-url';

const KEY = 'groq-credential';
const SHOW_ICON = 'writing-show-icon';
const settingsSchema = z.strictObject({ enabled: z.boolean(), model: z.enum(MODELS) });
const saveSchema = z.strictObject({
  type: z.literal('writing:save'),
  settings: settingsSchema,
  key: z.string().trim().regex(/^gsk_[\w-]+$/).max(200).optional(),
  removeKey: z.literal(true).optional(),
});
const toggleSchema = z.strictObject({ type: z.literal('writing:toggle-icon'), showIcon: z.boolean() });
const draftSchema = z.strictObject({ text: z.string().max(MAX_DRAFT) });
type Sender = Parameters<Parameters<typeof browser.runtime.onMessage.addListener>[0]>[1];

export function registerWriting(privateStorage: Promise<boolean>) {
  const requests = new Map<number, AbortController>();
  let queue: Promise<unknown> = Promise.resolve();

  async function read() {
    const values = await browser.storage.local.get([SETTINGS, KEY, SHOW_ICON]);
    const parsed = settingsSchema.safeParse(values[SETTINGS]);
    const settings = parsed.success ? parsed.data : { enabled: false, model: MODELS[0] };
    const key = typeof values[KEY] === 'string' ? values[KEY] : '';
    return { settings, key, showIcon: values[SHOW_ICON] !== false };
  }

  async function pageTab(sender: Sender) {
    const tab = sender.tab?.id;
    const url = httpUrl(sender.url);
    if (sender.id !== browser.runtime.id || tab === undefined || !url || sender.frameId !== 0 ||
        !sender.documentId || sender.documentLifecycle !== 'active' || sender.origin !== url.origin) return;
    const current = httpUrl((await browser.tabs.get(tab)).url);
    if (current?.origin === url.origin && await browser.permissions.contains({ origins: [hostPattern(url)] })) return tab;
  }

  browser.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== browser.runtime.id) return;
    const trusted = sender.url?.startsWith(browser.runtime.getURL(''));
    if (message?.type === 'writing:status' && !trusted) {
      return (async () => {
        if (!await privateStorage || await pageTab(sender) === undefined) return { available: false };
        const { settings, key, showIcon } = await read();
        return { available: settings.enabled && Boolean(key), showIcon, appearance: await readAppearance(browser.storage.local) };
      })().catch(() => ({ available: false }));
    }
    if (!trusted) return;
    const reply = async () => {
      if (!await privateStorage) return { ok: false };
      const { settings, key, showIcon } = await read();
      return { ok: true, settings, hasKey: Boolean(key), showIcon };
    };
    if (message?.type === 'writing:settings') return reply().catch(() => ({ ok: false }));
    const parsed = (message?.type === 'writing:toggle-icon' ? toggleSchema : saveSchema).safeParse(message);
    if (!parsed.success) return;
    const request = parsed.data;
    const operation = queue.then(async () => {
      if (!await privateStorage) return { ok: false };
      const current = await read();
      if (request.type === 'writing:toggle-icon') {
        await browser.storage.local.set({ [SHOW_ICON]: request.showIcon });
        return { ok: true, settings: current.settings, hasKey: Boolean(current.key), showIcon: request.showIcon };
      }
      if (request.key && request.removeKey) return { ok: false };
      const key = request.removeKey ? '' : request.key ?? current.key;
      const settings = { ...request.settings, enabled: request.settings.enabled && Boolean(key) };
      // Null clears the credential atomically with disabling the feature.
      await browser.storage.local.set({ [SETTINGS]: settings, [KEY]: key || null });
      return { ok: true, settings, hasKey: Boolean(key), showIcon: current.showIcon };
    }).catch(() => ({ ok: false }));
    queue = operation;
    return operation;
  });

  browser.runtime.onConnect.addListener(port => {
    if (port.name !== WRITING_PORT || !port.sender) return;
    const sender = port.sender;
    const controller = new AbortController();
    let started = false;
    port.onDisconnect.addListener(() => controller.abort());
    port.onMessage.addListener(async message => {
      if (started || controller.signal.aborted) return;
      started = true;
      const parsed = draftSchema.safeParse(message);
      let tab: number | undefined;
      let response: Revision = { ok: false, code: 'setup' };
      try {
        tab = await pageTab(sender);
        if (tab !== undefined && await privateStorage && !controller.signal.aborted) {
          requests.get(tab)?.abort();
          requests.set(tab, controller);
          const { settings, key } = await read();
          if (!parsed.success) response = { ok: false, code: 'input' };
          else if (settings.enabled && key) response = await correctGrammar(parsed.data.text, key, settings.model, controller.signal);
        }
      } catch {
        response = { ok: false, code: 'network' };
      } finally {
        if (tab !== undefined && requests.get(tab) === controller) requests.delete(tab);
        try { port.postMessage(response); } catch { /* The page already disconnected. */ }
      }
    });
  });

  function refresh(abort: boolean) {
    if (abort) for (const request of requests.values()) request.abort();
    void browser.tabs.query({}).then(tabs => Promise.allSettled(tabs.flatMap(tab =>
      tab.id === undefined ? [] : [browser.tabs.sendMessage(tab.id, { type: 'writing:refresh', reset: abort }, { frameId: 0 })],
    ))).catch(() => {});
  }

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[SETTINGS] || changes[KEY] || changes[SHOW_ICON] || changes.appearance) refresh(Boolean(changes[SETTINGS] || changes[KEY]));
  });
  browser.permissions.onRemoved.addListener(() => refresh(true));
}
