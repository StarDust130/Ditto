import { createCard } from '../src/features/autofill/card';
import { createDetector, eligible, formScope, metadata, type Control, type DetectedGroup } from '../src/features/autofill/detect';
import { accepts, undoFields, writeValue, type Applied } from '../src/features/autofill/fill';
import type { AutofillState, FillValue, MatchGroup, ToolbarFillResult, ToolbarRequest } from '../src/platform/autofill';

type Offer = { allowed: true; offerId: string; groups: MatchGroup[] };
const watched = 'input,textarea,label,form,[role="heading"],[role="listitem"]';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_idle',
  main() {
    let running = false;
    function start() {
      if (running) return;
      running = true;
      runAutofill(() => { running = false; });
    }
    // A paused document keeps only this listener so it can resume without a reload.
    browser.runtime.onMessage.addListener((message, sender) => {
      if (sender.id === browser.runtime.id && message?.type === 'autofill:refresh') start();
    });
    start();
  },
});

function runAutofill(onStop: () => void) {
  const scan = createDetector();
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const controller = new AbortController();
  const { signal } = controller;
  let href = location.href;
  let revision = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let positionFrame = 0;
  let scanRunning: Promise<void> | undefined;
  let scanAgain = false;
  let busy = false;
  let toolbarPending = false;
  let dismissed = false;
  let appearance: AutofillState['appearance'];
  let offer: Offer | undefined;
  let detected: DetectedGroup[] = [];
  let detectedControls = new Map<string, Control>();
  let resultControls: Control[] = [];
  let resultGroupId: string | undefined;
  let status = '';
  let applied: Applied[] = [];
  let previousFocus: HTMLElement | undefined;
  let observing = false;
  const emptyState = new WeakMap<Element, boolean>();
  const observed = new Set<Control>();
  const inView = new Set<Control>();
  const viewportObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const node = entry.target as Control;
      if (!observed.has(node)) continue;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.01) inView.add(node);
      else inView.delete(node);
    }
    render();
  }, { threshold: 0.01 });
  const canUndo = () => applied.some(({ node, value }) => eligible(node) && node.value === value);
  const card = createCard(() => {
    const returnFocus = document.activeElement === card.host;
    dismissed = true;
    card.remove();
    if (returnFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  }, () => { if (!toolbarPending) void fill(); }, () => { void undo(); });

  async function undo() {
    if (busy || href !== location.href || !canUndo()) return { ok: false };
    busy = true;
    render();
    const current = revision;
    try {
      const settings: AutofillState | undefined = await browser.runtime.sendMessage({
        type: 'autofill:state', href,
      }).catch(() => undefined);
      if (!settings?.allowed || current !== revision || href !== location.href) return { ok: false };
      const attempted = undoFields(applied);
      applied = [];
      await new Promise(resolve => setTimeout(resolve, 50));
      if (current !== revision || href !== location.href) return { ok: false };
      const changed = attempted.filter(node => eligible(node) && node.value === '').length;
      status = `Undid ${changed} ${changed === 1 ? 'field' : 'fields'}`;
      return { ok: changed > 0 };
    } catch {
      if (!browser.runtime?.id) stop();
      return { ok: false };
    } finally {
      busy = false;
      if (current === revision) render();
      schedule();
    }
  }

  function describeGroups() {
    return offer?.groups.map(({ groupId, fieldIds }, index) => {
      const title = detected.find(candidate => candidate.groupId === groupId)?.title ?? 'Form';
      return { groupId, title: title === 'Form' ? `Form ${index + 1}` : title, count: fieldIds.length };
    }) ?? [];
  }

  function render() {
    const visibleIds = new Set(offer?.groups.filter(group =>
      group.fieldIds.some(id => {
        const node = detectedControls.get(id);
        return node && inView.has(node) && eligible(node);
      }),
    ).map(group => group.groupId));
    const groups = describeGroups().filter(group => visibleIds.has(group.groupId));
    const resultVisible = status && (resultControls.some(node => inView.has(node) && eligible(node)) ||
      (resultGroupId && visibleIds.has(resultGroupId)));
    if (dismissed || (!resultVisible && !groups.length)) {
      card.remove();
      return;
    }
    card.theme(appearance);
    card.render(groups.map(({ groupId, ...group }) => ({ id: groupId, ...group })),
      resultVisible ? status : '', busy, Boolean(resultVisible && canUndo()));
  }

  function syncViewport() {
    const targets = new Set(resultControls.filter(node => node.isConnected));
    for (const group of offer?.groups ?? []) {
      for (const id of group.fieldIds) {
        const node = detectedControls.get(id);
        if (node) targets.add(node);
      }
    }
    for (const node of observed) {
      if (targets.has(node)) continue;
      viewportObserver.unobserve(node);
      observed.delete(node);
      inView.delete(node);
    }
    for (const node of targets) {
      if (!observed.has(node)) {
        observed.add(node);
        viewportObserver.observe(node);
      }
    }
  }

  function navigate() {
    revision++;
    href = location.href;
    dismissed = false;
    offer = undefined;
    applied = [];
    status = '';
    resultControls = [];
    resultGroupId = undefined;
    syncViewport();
    card.remove();
    schedule();
  }

  function refresh() {
    if (busy || toolbarPending || signal.aborted) return;
    if (scanRunning) {
      scanAgain = true;
      return;
    }
    scanRunning = scanPage(false).finally(() => {
      scanRunning = undefined;
      if (scanAgain) {
        scanAgain = false;
        schedule();
      }
    });
  }

  async function scanPage(fromToolbar: boolean) {
    if (location.href !== href) navigate();
    const current = revision;
    const url = href;
    try {
      const settings: AutofillState | undefined = await browser.runtime.sendMessage({ type: 'autofill:state', href: url });
      if (current !== revision || location.href !== url) return;
      if (!settings?.allowed) {
        stop();
        return;
      }
      appearance = settings.appearance;
      if (!observing) {
        observer.observe(document.documentElement, observation);
        observing = true;
      }
      if (dismissed && !fromToolbar) return;
      const { groups, controls } = scan(document, new URL(url));
      const response: Offer | undefined = groups.length ? await browser.runtime.sendMessage({
        type: 'autofill:match', href: url, groups: groups.map(({ groupId, fields }) => ({ groupId, fields })),
      }) : undefined;
      if (current !== revision || busy || location.href !== url) return;
      detected = groups;
      detectedControls = controls;
      offer = response?.allowed ? response : undefined;
      syncViewport();
      if (!fromToolbar) render();
    } catch {
      stop();
    }
  }

  function schedule() {
    if (timer !== undefined || signal.aborted) return;
    timer = setTimeout(() => {
      timer = undefined;
      void refresh();
    }, 75);
  }

  async function fill(groupId = card.select.value, fromToolbar = false) {
    const selected = offer?.groups.find(group => group.groupId === groupId);
    if (!selected || !offer || busy || href !== location.href) return false;
    busy = true;
    const offerId = offer.offerId;
    const current = ++revision;
    const url = href;
    const pageUrl = new URL(url);
    const expected = new Set(selected.fieldIds);
    const { groups, controls } = scan(document, pageUrl);
    const group = groups.find(item => item.groupId === selected.groupId);
    const fields = group?.fields.filter(field => expected.has(field.fieldId)) ?? [];
    const first = fields[0] && controls.get(fields[0].fieldId);
    const originalScope = first && formScope(first, pageUrl);
    const byId = new Map(fields.map(({ fieldId, ...details }) => [fieldId, JSON.stringify(details)]));
    status = '';
    resultGroupId = selected.groupId;
    resultControls = [...expected].flatMap(id => {
      const node = controls.get(id) ?? detectedControls.get(id);
      return node ? [node] : [];
    });
    if (!fromToolbar) render();
    try {
      const response: { values?: FillValue[] } | undefined = fields.length ? await browser.runtime.sendMessage({
        type: 'autofill:fill', href: url, offerId, groupId: selected.groupId, fields,
      }) : undefined;
      if (current !== revision || location.href !== url || signal.aborted) return false;
      const written: Applied[] = [];
      for (const { fieldId, value } of response?.values ?? []) {
        if (location.href !== url || current !== revision) break;
        const node = controls.get(fieldId);
        if (node && formScope(node, pageUrl) === originalScope && accepts(node, value) &&
            byId.get(fieldId) === JSON.stringify(metadata(node, pageUrl))) {
          writeValue(node, value);
          written.push({ node, value });
        }
      }
      // Give controlled inputs a chance to render their final value.
      await new Promise(resolve => setTimeout(resolve, 50));
      if (current !== revision || location.href !== url || signal.aborted) return false;
      applied = written.filter(({ node, value }) => eligible(node) && node.value === value);
      const skipped = expected.size - applied.length;
      status = applied.length ? `${applied.length} filled${skipped ? ` · ${skipped} skipped` : ''}`
        : `Nothing filled · ${skipped} skipped`;
      if (fromToolbar && applied.length) dismissed = true;
      return applied.length > 0;
    } catch {
      if (current === revision) status = 'Could not fill this form';
      return false;
    } finally {
      busy = false;
      if (current === revision) {
        offer = undefined;
        syncViewport();
        render();
      }
      schedule();
    }
  }

  async function fillFromToolbar(selection: Extract<ToolbarRequest, { type: 'autofill:toolbar-fill' }>['selection']): Promise<ToolbarFillResult> {
    if (busy || toolbarPending || signal.aborted) return { status: 'unavailable' };
    toolbarPending = true;
    try {
      await scanRunning;
      if (selection && (selection.offerId !== offer?.offerId || href !== location.href)) return { status: 'stale' };
      if (!selection) {
        offer = undefined;
        await scanPage(true);
      }
      if (signal.aborted) return { status: 'unavailable' };
      const groups = describeGroups();
      if (!offer || !groups.length) return { status: 'empty' };
      if (!selection && groups.length > 1) return { status: 'choose', groups, offerId: offer.offerId };
      const groupId = selection?.groupId ?? groups[0]?.groupId;
      return groupId && await fill(groupId, true) ? { status: 'filled' } : { status: 'stale' };
    } finally {
      toolbarPending = false;
    }
  }

  function reposition() {
    if (!card.host.isConnected || positionFrame) return;
    positionFrame = requestAnimationFrame(() => {
      positionFrame = 0;
      card.theme(appearance);
      card.position();
    });
  }

  function onMessage(message: ToolbarRequest | { type: 'autofill:location' | 'autofill:refresh' }, sender: { id?: string }) {
    if (sender.id !== browser.runtime.id) return;
    if (message?.type === 'autofill:location') return Promise.resolve(location.href);
    if (message?.type === 'autofill:toolbar-status') return Promise.resolve({ canUndo: canUndo() });
    if (message?.type === 'autofill:toolbar-undo') return undo();
    if (message?.type === 'autofill:toolbar-fill') return fillFromToolbar(message.selection);
    if (message?.type === 'autofill:refresh') {
      revision++;
      offer = undefined;
      // Keep an in-flight fill from writing after settings/profile changes.
      render();
      schedule();
    }
  }

  function stop() {
    controller.abort();
    observer.disconnect();
    viewportObserver.disconnect();
    if (browser.runtime?.id) browser.runtime.onMessage.removeListener(onMessage);
    clearTimeout(timer);
    cancelAnimationFrame(positionFrame);
    card.remove();
    applied = [];
    onStop();
  }

  const observer = new MutationObserver(records => {
    const relevant = records.some(record => {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      if (!target || target === card.host) return false;
      if (record.type === 'attributes') {
        if (target === document.documentElement || target === document.body) reposition();
        return target.matches(watched) || Boolean(target.querySelector('input,textarea'));
      }
      if (target.closest('label,[role="heading"]')) return true;
      const labelSource = target.closest('[id]');
      if (labelSource && document.querySelector(`[aria-labelledby~="${CSS.escape(labelSource.id)}"]`)) return true;
      return [...record.addedNodes, ...record.removedNodes].some(node =>
        node instanceof Element && node !== card.host && (node.matches(watched) || Boolean(node.querySelector(watched))));
    });
    if (relevant) schedule();
  });
  const observation = {
    childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['type', 'id', 'name', 'autocomplete', 'placeholder', 'aria-label', 'aria-labelledby',
      'aria-hidden', 'role', 'form', 'for', 'disabled', 'readonly', 'hidden', 'inert', 'style', 'class',
      'maxlength', 'minlength', 'value', 'pattern', 'min', 'max', 'step', 'data-theme'],
  };
  document.addEventListener('input', event => {
    if (!observing) return;
    const node = event.target;
    if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) return;
    if (event.isTrusted) applied = applied.filter(item => item.node !== node);
    const empty = node.value === '';
    if (emptyState.get(node) !== empty && eligible(node)) schedule();
    emptyState.set(node, empty);
  }, { signal });
  document.addEventListener('focusin', event => {
    if (event.target instanceof HTMLElement && event.target !== card.host) previousFocus = event.target;
    reposition();
  }, { signal });
  window.addEventListener('scroll', reposition, { signal, capture: true, passive: true });
  window.addEventListener('resize', reposition, { signal, passive: true });
  systemTheme.addEventListener('change', reposition, { signal });
  const navigation = (window as Window & { navigation?: EventTarget }).navigation;
  navigation?.addEventListener('currententrychange', navigate, { signal });
  window.addEventListener('popstate', () => { if (location.href !== href) navigate(); }, { signal });
  window.addEventListener('hashchange', () => { if (location.href !== href) navigate(); }, { signal });
  window.addEventListener('pagehide', event => {
    if (event.persisted) {
      observer.disconnect();
      viewportObserver.disconnect();
      observed.clear();
      inView.clear();
      observing = false;
      card.remove();
      applied = [];
      revision++;
    } else stop();
  }, { signal });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    navigate();
  }, { signal });
  browser.runtime.onMessage.addListener(onMessage);
  schedule();
}
