import { z } from 'zod';
import { resolveGroup } from '../features/autofill/resolve';
import { readAppearance } from './appearance';
import { AUTOFILL_KEY, getAutofillSettings, scanRequest } from './autofill';
import { hostPattern, httpUrl } from './site-url';
import { PROFILE_KEY, readProfile } from './profile';

const siteRequest = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('autofill:toolbar-status') }),
  z.strictObject({ type: z.literal('autofill:toolbar-undo') }),
  z.strictObject({
    type: z.literal('autofill:toolbar-fill'),
    selection: z.strictObject({ groupId: z.string().regex(/^\d{1,8}$/), offerId: z.uuid() }).optional(),
  }),
  z.strictObject({ type: z.literal('autofill:toggle'), enabled: z.boolean() }),
  z.strictObject({ type: z.literal('autofill:settings') }),
]);

type Sender = Parameters<Parameters<typeof browser.runtime.onMessage.addListener>[0]>[1];
type Request = z.infer<typeof scanRequest>;
type Match = Extract<Request, { type: 'autofill:match' }>;
type Offer = { id: string; href: string; documentId: string; created: number; groups: Match['groups']; revision: string };

async function revision(profile: Awaited<ReturnType<typeof readProfile>>) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(profile)));
  return new Uint8Array(hash).join(',');
}

function sameFields(a: Match['groups'][number]['fields'][number], b: typeof a) {
  return Object.keys(a).every(key => a[key as keyof typeof a] === b[key as keyof typeof b]) &&
    Object.keys(b).every(key => a[key as keyof typeof a] === b[key as keyof typeof b]);
}

export function registerAutofill() {
  const offers = new Map<number, Offer>();
  let revisionNumber = 0;
  function refreshTabs() {
    revisionNumber++;
    offers.clear();
    void browser.tabs.query({}).then(tabs => Promise.allSettled(tabs.map(tab =>
      tab.id === undefined ? undefined : browser.tabs.sendMessage(tab.id, { type: 'autofill:refresh' }, { frameId: 0 }),
    ))).catch(() => {});
  }
  browser.permissions.onRemoved.addListener(refreshTabs);
  browser.tabs.onRemoved.addListener(tabId => { offers.delete(tabId); });
  browser.tabs.onUpdated.addListener((tabId, change) => {
    if (change.status === 'loading') offers.delete(tabId);
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[AUTOFILL_KEY] || changes[PROFILE_KEY] || changes.appearance) refreshTabs();
  });

  async function handlePage(request: Request, sender: Sender) {
    const started = revisionNumber;
    const url = httpUrl(request.href);
    const tabId = sender.tab?.id;
    if (!url || tabId === undefined || !sender.documentId || sender.frameId !== 0 ||
        sender.documentLifecycle !== 'active' || sender.origin !== url.origin ||
        httpUrl(sender.url)?.origin !== url.origin) return;
    const current = async () => {
      if (!(await getAutofillSettings()).enabled ||
          !await browser.permissions.contains({ origins: [hostPattern(url)] }) ||
          (await browser.tabs.get(tabId)).url !== url.href) return false;
      const href = await browser.tabs.sendMessage(tabId, { type: 'autofill:location' },
        { documentId: sender.documentId }).catch(() => undefined);
      return href === url.href;
    };
    if (!await current()) return { allowed: false };
    if (request.type === 'autofill:state') {
      return { allowed: true, appearance: await readAppearance(browser.storage.local) };
    }
    if (request.type === 'autofill:match') {
      const profile = await readProfile(browser.storage.local);
      const matched = request.groups.flatMap(group => {
        const fieldIds = resolveGroup(group.fields, profile).map(field => field.fieldId);
        return fieldIds.length ? [{ groupId: group.groupId, fieldIds }] : [];
      });
      const offerId = crypto.randomUUID();
      const signature = await revision(profile);
      if (!await current() || started !== revisionNumber) return;
      offers.set(tabId, {
        id: offerId, href: url.href, documentId: sender.documentId, created: Date.now(), revision: signature,
        groups: matched.map(group => ({
          groupId: group.groupId,
          fields: request.groups.find(item => item.groupId === group.groupId)!.fields
            .filter(field => group.fieldIds.includes(field.fieldId)),
        })),
      });
      return { allowed: true, offerId, groups: matched };
    }
    const offer = offers.get(tabId);
    if (!offer || offer.id !== request.offerId || offer.documentId !== sender.documentId ||
        offer.href !== url.href || Date.now() - offer.created > 300_000) return;
    offers.delete(tabId);
    const group = offer.groups.find(item => item.groupId === request.groupId);
    if (!group || request.fields.some(field => !group.fields.some(original => sameFields(original, field)))) return;
    const profile = await readProfile(browser.storage.local);
    if (await revision(profile) !== offer.revision || !await current() || started !== revisionNumber) return;
    const requested = new Set(request.fields.map(field => field.fieldId));
    return { allowed: true, values: resolveGroup(group.fields, profile).filter(field => requested.has(field.fieldId)) };
  }

  async function handleControls(request: z.infer<typeof siteRequest>) {
    if (request.type === 'autofill:settings') return getAutofillSettings();
    if (request.type === 'autofill:toggle') {
      await browser.storage.local.set({ [AUTOFILL_KEY]: { enabled: request.enabled } });
      return { ok: true };
    }
    if (!(await getAutofillSettings()).enabled) return;
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!httpUrl(tab?.url) || tab?.id === undefined) return;
    return browser.tabs.sendMessage(tab.id, request, { frameId: 0 });
  }

  browser.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== browser.runtime.id) return;
    if (sender.url?.startsWith(browser.runtime.getURL(''))) {
      const parsed = siteRequest.safeParse(message);
      if (!parsed.success) return;
      return handleControls(parsed.data).catch(() => undefined);
    }
    const parsed = scanRequest.safeParse(message);
    if (parsed.success) return handlePage(parsed.data, sender).catch(() => undefined);
  });
}
