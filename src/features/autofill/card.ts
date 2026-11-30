import type { AutofillState } from '../../platform/autofill';

const css = `
  :host { all: initial; position: fixed; z-index: 10000; width: min(236px, calc(100vw - 24px)); }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  section { --surface: #fff; --text: #242421; --muted: #696962; --line: #e2e2dc;
    --hover: #f7f7f5; --accent: #6644aa; --tint: #f0ebf8;
    font: 13px/1.35 system-ui, sans-serif; color: var(--text); background: var(--surface); border: 1px solid var(--line);
    border-radius: 13px; padding: 11px; box-shadow: 0 3px 8px #1718190d, 0 14px 32px #17181921; color-scheme: light; }
  :host([data-theme="dark"]) section { --surface: #1e2021; --text: #eeeeea; --muted: #adafaf; --line: #373a3b;
    --hover: #2b2e30; --accent: #d0bbf8; --tint: #332a44; color-scheme: dark; }
  header { display: flex; align-items: center; gap: 8px; }
  .mark { width: 30px; height: 30px; align-self: flex-start; flex-shrink: 0; display: grid; place-items: center;
    border-radius: 8px; background: var(--tint); color: var(--accent); }
  [data-filled] .mark { background: #e6f3ec; color: #216b48; }
  :host([data-theme="dark"]) [data-filled] .mark { background: #253b32; color: #a3d8b9; }
  .copy { flex: 1; min-width: 0; }
  strong { font-weight: 650; }
  p { margin: 1px 0 0; font-size: 11px; color: var(--muted); }
  button, select { font: inherit; color: inherit; }
  button { cursor: pointer; border: 0; border-radius: 7px; background: transparent; }
  button:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  select { display: block; width: 100%; margin-top: 9px; min-height: 32px; padding: 0 6px;
    background: var(--surface); border: 1px solid var(--line); border-radius: 7px; }
  .action { display: flex; align-items: center; justify-content: space-between; gap: 6px; width: 100%; margin-top: 9px;
    min-height: 35px; padding: 4px 11px; background: var(--tint); color: var(--accent); font-weight: 650; }
  .action:hover { background: color-mix(in srgb, var(--tint), var(--accent) 9%); }
  button[disabled] { opacity: .6; cursor: wait; }
  .close { align-self: flex-start; display: grid; place-items: center; width: 26px; height: 28px; padding: 0; color: var(--muted); }
  .undo { font-size: 12px; font-weight: 600; color: var(--accent); min-height: 28px; padding: 0 5px; }
  .close:hover, .undo:hover { background: var(--hover); }
`;

const icon = (path: string) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const scanMark = icon('M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3m-8 0H5a1 1 0 0 1-1-1v-3m0-4h16');
const checkMark = icon('m5 12 4 4L19 6');

function darkBackground(element: Element | null): boolean | undefined {
  if (!element) return;
  const color = getComputedStyle(element).backgroundColor;
  const rgb = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(color);
  if (!rgb || (rgb[4] !== undefined && Number(rgb[4]) < 0.95)) return;
  return 0.2126 * Number(rgb[1]) + 0.7152 * Number(rgb[2]) + 0.0722 * Number(rgb[3]) < 128;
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
  section.innerHTML = `<header><span class="mark">${scanMark}</span>
    <div class="copy"><strong>Autofill</strong><p role="status"></p></div>
    <button class="undo" type="button">Undo</button>
    <button type="button" class="close" aria-label="Dismiss Ditto">${icon('m7 7 10 10M17 7 7 17')}</button>
    </header><select aria-label="Form to fill"></select>
    <button class="action" type="button">Fill all ${icon('M5 12h13m-5-5 5 5-5 5')}</button>`;
  root.append(section);
  const status = section.querySelector('p')!;
  const mark = section.querySelector('.mark')!;
  const select = section.querySelector('select')!;
  const fill = section.querySelector<HTMLButtonElement>('.action')!;
  const undo = section.querySelector<HTMLButtonElement>('.undo')!;
  section.querySelector('.close')!.addEventListener('click', event => { if (event.isTrusted) onDismiss(); });
  section.addEventListener('keydown', event => { if (event.isTrusted && event.key === 'Escape') onDismiss(); });
  fill.addEventListener('click', event => { if (event.isTrusted) onFill(); });
  undo.addEventListener('click', event => { if (event.isTrusted) onUndo(); });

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
  }

  return {
    host, select, position,
    remove() { host.remove(); },
    theme(appearance: AutofillState['appearance']) {
      const scheme = getComputedStyle(document.documentElement).colorScheme;
      const explicit = scheme === 'dark' || scheme === 'light' ? scheme === 'dark' : undefined;
      const dark = explicit ?? darkBackground(document.body) ?? darkBackground(document.documentElement) ??
        matchMedia('(prefers-color-scheme: dark)').matches;
      host.dataset.theme = appearance && appearance !== 'auto' ? appearance : dark ? 'dark' : 'light';
    },
    render(groups: { id: string; title: string; count: number }[], result: string, busy: boolean, canUndo: boolean) {
      if (!host.isConnected) document.documentElement.append(host);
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
      if (canUndo !== section.hasAttribute('data-filled')) {
        section.toggleAttribute('data-filled', canUndo);
        mark.innerHTML = canUndo ? checkMark : scanMark;
      }
      position();
    },
  };
}
