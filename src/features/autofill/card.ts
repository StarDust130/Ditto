import logoData from '../../../public/icon/48.png?inline';
import { pageTheme } from '../page-theme';
import type { AutofillState } from '../../platform/autofill';

const css = `
  :host { all: initial; position: fixed; z-index: 10000; width: min(260px, calc(100vw - 24px)); }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  section {
    --surface: #fff; --text: #252329; --muted: #66616a; --line: #e5e2e6; --hover: #f3f1f4;
    --brand: #f3eee7; --action: #29262d; --action-hover: #433d48; --action-text: #fff;
    display: grid; grid-template-columns: 32px minmax(0, 1fr) auto 22px;
    grid-template-areas: "logo copy action close"; align-items: center; column-gap: 8px;
    padding: 9px 9px 9px 10px; border: 1px solid var(--line); border-radius: 15px;
    background: var(--surface); color: var(--text); color-scheme: light;
    font: 13px/1.25 system-ui, sans-serif; box-shadow: 0 6px 20px #1b162018, 0 1px 3px #1b162015;
  }
  :host([data-theme="dark"]) section {
    --surface: #242326; --text: #f4eff5; --muted: #bcb5bf; --line: #3c383f; --hover: #35313a;
    --brand: #363137; --action: #eee8ef; --action-hover: #fff; --action-text: #28242c; color-scheme: dark;
  }
  section:has(select:not([hidden])) {
    grid-template-areas: "logo copy copy close" "picker picker action action"; row-gap: 9px;
  }
  .mark {
    grid-area: logo; display: grid; place-items: center; width: 32px; height: 32px;
    border-radius: 10px; background: var(--brand);
  }
  .mark canvas { display: block; width: 24px; height: 24px; }
  .copy { grid-area: copy; min-width: 0; }
  strong { display: block; font-size: 13px; font-weight: 650; letter-spacing: -.01em; }
  p { margin: 2px 0 0; font-size: 11px; color: var(--muted); }
  button, select { font: inherit; color: inherit; }
  button {
    border: 0; cursor: pointer; border-radius: 8px; background: transparent;
    transition: background-color 140ms ease;
  }
  button:focus-visible, select:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
  button:disabled { opacity: .6; cursor: wait; }
  select {
    grid-area: picker; min-width: 0; width: 100%; min-height: 32px; padding: 0 6px;
    background: var(--surface); border: 1px solid var(--line); border-radius: 8px; font-size: 12px;
  }
  .action, .undo { grid-area: action; min-height: 30px; padding: 0 10px; font-size: 12px; font-weight: 650; }
  .action { background: var(--action); color: var(--action-text); }
  .action:hover:not(:disabled) { background: var(--action-hover); }
  .close {
    grid-area: close; width: 22px; height: 26px; padding: 0; color: var(--muted);
    font: 17px/1 system-ui, sans-serif;
  }
  .close:hover, .undo:hover:not(:disabled) { background: var(--hover); }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
`;

const CARD_TIMEOUT_MS = 5_000;
let logo: Promise<ImageBitmap> | undefined;

function drawLogo(canvas: HTMLCanvasElement) {
  // Decode the bundled asset locally so the site's image policy cannot block the logo.
  if (!logo) {
    const encoded = logoData.slice(logoData.indexOf(',') + 1);
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    logo = createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  }
  void logo.then(bitmap => canvas.getContext('2d')?.drawImage(bitmap, 0, 0)).catch(() => {});
}

export function createCard(onDismiss: () => void, onFill: () => void, onUndo: () => void) {
  const host = document.createElement('div');
  host.dataset.dittoAutofill = '';
  const root = host.attachShadow({ mode: 'closed' });
  const style = new CSSStyleSheet();
  style.replaceSync(css);
  root.adoptedStyleSheets = [style];
  const section = document.createElement('section');
  section.setAttribute('aria-label', 'Ditto autofill');
  section.innerHTML = `<span class="mark" aria-hidden="true"><canvas width="48" height="48"></canvas></span>
    <div class="copy"><strong>Autofill</strong><p role="status"></p></div>
    <select aria-label="Form to fill"></select>
    <button class="action" type="button">Fill all</button>
    <button class="undo" type="button">Undo</button>
    <button type="button" class="close" aria-label="Dismiss Ditto">×</button>`;
  root.append(section);
  const status = section.querySelector('p')!;
  const brand = section.querySelector('canvas')!;
  let logoDrawn = false;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let displayedResult = '';
  let pending = false;
  const select = section.querySelector('select')!;
  const fill = section.querySelector<HTMLButtonElement>('.action')!;
  const undo = section.querySelector<HTMLButtonElement>('.undo')!;
  section.querySelector('.close')!.addEventListener('click', event => { if (event.isTrusted) onDismiss(); });
  section.addEventListener('keydown', event => { if (event.isTrusted && event.key === 'Escape') onDismiss(); });
  fill.addEventListener('click', event => { if (event.isTrusted) onFill(); });
  undo.addEventListener('click', event => { if (event.isTrusted) onUndo(); });

  function clearExpiry() {
    clearTimeout(expiry);
    expiry = undefined;
  }

  function position() {
    if (!host.isConnected) return;
    const { width, height } = host.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;
    const blockers = [...document.querySelectorAll('input:not([type=hidden]),textarea,select,button,[contenteditable],[role=button],a[href]')]
      .map(node => node.getBoundingClientRect())
      .filter(rect => rect.width && rect.height && rect.bottom > 0 && rect.top < viewportHeight);
    const left = 12;
    const right = Math.max(left, viewportWidth - width - 12);
    const top = 12;
    const bottom = Math.max(top, viewportHeight - height - 12);
    const corners = [[right, top], [right, bottom], [left, top], [left, bottom]] as const;
    const spot = corners.find(([x, y]) =>
      blockers.every(rect => rect.right <= x || rect.left >= x + width || rect.bottom <= y || rect.top >= y + height));
    host.style.visibility = spot ? 'visible' : 'hidden';
    if (spot) {
      host.style.left = `${spot[0]}px`;
      host.style.top = `${spot[1]}px`;
    }
    if (!spot || pending) clearExpiry();
    else expiry ??= setTimeout(onDismiss, CARD_TIMEOUT_MS);
  }

  return {
    host, select, position,
    remove() {
      clearExpiry();
      host.remove();
    },
    theme(appearance: AutofillState['appearance']) {
      host.dataset.theme = pageTheme(appearance);
    },
    render(groups: { id: string; title: string; count: number }[], result: string, busy: boolean, canUndo: boolean) {
      if (!host.isConnected) document.documentElement.append(host);
      if (displayedResult !== result || pending !== busy) clearExpiry();
      displayedResult = result;
      pending = busy;
      if (!logoDrawn) {
        logoDrawn = true;
        drawLogo(brand);
      }
      const previous = select.value;
      if (JSON.stringify(Array.from(select.options, item => [item.value, item.text])) !==
          JSON.stringify(groups.map(group => [group.id, group.title]))) {
        select.replaceChildren(...groups.map(group => new Option(group.title, group.id)));
        if (groups.some(group => group.id === previous)) select.value = previous;
      }
      const update = () => {
        const count = groups.find(group => group.id === select.value)?.count ?? 0;
        status.textContent = result || `${count} matching ${count === 1 ? 'field' : 'fields'}`;
      };
      select.onchange = update;
      update();
      select.hidden = groups.length <= 1 || Boolean(result);
      fill.hidden = groups.length === 0 || Boolean(result);
      fill.disabled = busy;
      undo.hidden = !canUndo;
      undo.disabled = busy;

      position();
    },
  };
}
