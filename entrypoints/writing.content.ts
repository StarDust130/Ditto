import { createRequestId, type ActivityCode } from '../src/features/writing/activity';
import { fieldTheme } from '../src/features/page-theme';
import { validDraft, WRITING_PORT, type Revision } from '../src/features/writing/contract';
import { captureDraft, draftIsCurrent, hasText, replaceDraft, writingField, type WritingField } from '../src/features/writing/field';
import { writingPanel } from '../src/features/writing/panel';
import type { Appearance } from '../src/platform/appearance';

function focused() {
  let node = document.activeElement;
  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
  return node;
}

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_idle',
  main(ctx) {
    let available = false;
    let showIcon = true;
    let appearance: Appearance = 'auto';
    let refreshId = 0;
    let panel: ReturnType<typeof writingPanel> | undefined;
    let field: WritingField | undefined;
    let intersection: IntersectionObserver | undefined;
    let resize: ResizeObserver | undefined;
    let port: ReturnType<typeof browser.runtime.connect> | undefined;
    let requestDeadline: ReturnType<typeof setTimeout> | undefined;
    let feedback: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;
    let composing = false;
    let inView = false;

    function record(code: ActivityCode, requestId?: string) {
      if (ctx.isInvalid) return;
      try { void browser.runtime.sendMessage({ type: 'writing:outcome', code, ...(requestId ? { requestId } : {}) }).catch(() => {}); } catch { /* Runtime ended. */ }
    }

    function clear() {
      const connection = port;
      port = undefined;
      clearTimeout(requestDeadline);
      requestDeadline = undefined;
      try { connection?.disconnect(); } catch { /* The worker already stopped. */ }
      clearTimeout(feedback);
      feedback = undefined;
      panel?.show('ready');
    }

    function detach() {
      cancelAnimationFrame(raf);
      raf = 0;
      field = undefined;
      composing = inView = false;
      intersection?.disconnect();
      resize?.disconnect();
      clear();
      panel?.host.remove();
    }

    function place() {
      if (ctx.isInvalid || !panel || !field) return;
      const active = focused();
      if (writingField(field) !== field || (active !== field && active !== panel.host)) {
        detach();
        return;
      }
      const rect = field.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = (viewport?.offsetLeft ?? 0) + 4;
      const top = (viewport?.offsetTop ?? 0) + 4;
      const right = left + (viewport?.width ?? document.documentElement.clientWidth) - 8;
      const bottom = top + (viewport?.height ?? window.innerHeight) - 8;
      if (!hasText(field) || !inView || rect.bottom <= top || rect.top >= bottom || rect.right <= left || rect.left >= right) {
        panel.host.hidden = true;
        return;
      }
      if (!showIcon) {
        panel.host.hidden = true;
        return;
      }
      const size = rect.height < 30 ? 24 : 28;
      const x = rect.width < 72 ? rect.right + 4 : rect.right - size - 5;
      const y = rect.top + Math.min(5, (rect.height - size) / 2);
      const clampedX = Math.max(left, Math.min(x, right - size));
      const clampedY = Math.max(top, Math.min(y, bottom - size));
      panel.theme(fieldTheme(field, appearance));
      panel.host.toggleAttribute('data-above', clampedY > bottom - 90);
      panel.host.style.setProperty('--size', `${size}px`);
      panel.host.style.setProperty('--status-width', `${Math.min(234, clampedX + size - left)}px`);
      panel.host.style.left = `${clampedX}px`;
      panel.host.style.top = `${clampedY}px`;
      panel.host.hidden = false;
    }

    function schedule() {
      if (raf || !field) return;
      raf = requestAnimationFrame(() => { raf = 0; place(); });
    }

    function report(state: 'done' | 'error', message: string) {
      clearTimeout(feedback);
      panel?.show(state, message);
      feedback = setTimeout(() => {
        feedback = undefined;
        panel?.show('ready');
      }, state === 'error' ? 6500 : 1300);
    }

    function request() {
      if (ctx.isInvalid || composing || port) return;
      if (!available) { record('setup'); return; }
      if (!field || !panel || writingField(field) !== field) { record('unsupported'); return; }
      const draft = captureDraft(field);
      if (!draft) {
        record('unsupported');
        return;
      }
      if (!validDraft(draft.text)) {
        record('input');
        return;
      }
      const url = location.href;
      const requestId = createRequestId();
      clear();
      panel.show('busy', 'Checking grammar…');
      try {
        const channel = browser.runtime.connect({ name: WRITING_PORT });
        port = channel;
        // Recover even if a worker disconnect or a response is lost.
        requestDeadline = setTimeout(() => {
          if (port !== channel) return;
          clear();
          record('timeout', requestId);
        }, 20_000);
        channel.onMessage.addListener((reply: Revision) => {
          if (port !== channel) return;
          clear();
          if (url !== location.href || !draftIsCurrent(draft)) { record('changed', requestId); return; }
          if (!reply.ok) return;
          if (reply.text === draft.text) {
            record('unchanged', requestId);
            return;
          }
          const active = focused();
          if (active === panel?.host) draft.node.focus({ preventScroll: true });
          if (focused() !== draft.node) { record('no-focus', requestId); return; }
          if (!replaceDraft(draft, reply.text)) {
            record('rejected', requestId);
            return;
          }
          record('corrected', requestId);
          report('done', 'Grammar corrected.');
        });
        channel.onDisconnect.addListener(() => {
          if (port !== channel) return;
          clear();
          if (!ctx.isInvalid) record('network', requestId);
        });
        channel.postMessage({ text: draft.text, requestId });
      } catch {
        clear();
        if (!ctx.isInvalid) record('network');
      }
    }

    function sync(target: EventTarget | null) {
      if (ctx.isInvalid || target === panel?.host) return;
      const next = available ? writingField(target) : undefined;
      if (next === field) return;
      detach();
      if (!next) return;
      field = next;
      if (!panel) {
        panel = writingPanel();
        // Keep focus and the selected text in the field when clicking the overlay.
        panel.trigger.onmousedown = event => { if (event.button === 0) event.preventDefault(); };
        panel.trigger.onclick = event => { if (event.isTrusted) request(); };
      }
      panel.host.hidden = true;
      document.documentElement.append(panel.host);
      intersection = new IntersectionObserver(([entry]) => {
        if (entry?.target !== field || !entry) return;
        inView = entry.isIntersecting;
        schedule();
      });
      intersection.observe(field);
      resize = new ResizeObserver(schedule);
      resize.observe(field);
      schedule();
    }

    async function refresh(reset = false) {
      if (ctx.isInvalid) return;
      const id = ++refreshId;
      if (reset) { available = false; detach(); }
      try {
        const state = await browser.runtime.sendMessage({ type: 'writing:status' });
        if (id !== refreshId || ctx.isInvalid) return;
        available = state?.available === true;
        showIcon = state?.showIcon !== false;
        appearance = state?.appearance ?? 'auto';
        if (available) sync(focused());
        else detach();
        schedule();
      } catch {
        if (id !== refreshId || ctx.isInvalid) return;
        available = false;
        detach();
      }
    }

    ctx.addEventListener(document, 'focusin', event => sync(event.composedPath()[0] ?? null), true);
    ctx.addEventListener(document, 'focusout', schedule, true);
    ctx.addEventListener(document, 'input', event => {
      if (!field || writingField(event.composedPath()[0] ?? null) !== field) return;
      if (port || feedback !== undefined) clear();
      if (showIcon && panel?.host.hidden === hasText(field)) schedule();
    }, true);
    ctx.addEventListener(document, 'compositionstart', event => {
      if (event.composedPath()[0] !== field) return;
      composing = true;
      if (port) clear();
    }, true);
    ctx.addEventListener(document, 'compositionend', () => { composing = false; }, true);
    ctx.addEventListener(document, 'keydown', event => {
      if (!(event instanceof KeyboardEvent) || !event.isTrusted || event.isComposing || event.repeat) return;
      const shortcut = event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyG';
      if (shortcut) {
        sync(focused());
        event.preventDefault();
        event.stopPropagation();
        if (available) request();
        else {
          const target = focused();
          void refresh().then(() => {
            if (!ctx.isInvalid && focused() === target) request();
          });
        }
      } else if (event.key === 'Escape' && port) {
        event.preventDefault();
        event.stopPropagation();
        clear();
      }
    }, true);
    ctx.addEventListener(window, 'focus', () => { if (!port) void refresh(); });
    ctx.addEventListener(document, 'visibilitychange', () => {
      if (document.visibilityState === 'visible' && !port) void refresh();
    });
    ctx.addEventListener(window, 'resize', schedule);
    ctx.addEventListener(window, 'scroll', schedule, true);
    if (visualViewport) {
      ctx.addEventListener(visualViewport, 'resize', schedule);
      ctx.addEventListener(visualViewport, 'scroll', schedule);
    }
    ctx.addEventListener(matchMedia('(prefers-color-scheme: dark)'), 'change', schedule);
    ctx.addEventListener(window, 'wxt:locationchange', () => { void refresh(true); });
    ctx.addEventListener(window, 'pagehide', () => { refreshId++; detach(); });
    ctx.addEventListener(window, 'pageshow', () => { void refresh(); });
    const listener: Parameters<typeof browser.runtime.onMessage.addListener>[0] = (message, sender) => {
      if (sender.id !== browser.runtime.id || !sender.url?.startsWith(browser.runtime.getURL(''))) return;
      if (message?.type === 'writing:alive') return Promise.resolve(!ctx.isInvalid);
      if (message?.type === 'writing:refresh') void refresh(message.reset === true);
    };
    browser.runtime.onMessage.addListener(listener);
    ctx.onInvalidated(() => {
      cancelAnimationFrame(raf);
      detach();
      // Chromium removes the message listener itself when this runtime disappears.
      if (browser.runtime?.id) browser.runtime.onMessage.removeListener(listener);
    });
    void refresh();
  },
});
