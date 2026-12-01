const css = `
  :host { all: initial; position: fixed; z-index: 9999; color-scheme: light; --base: #fff; --ink: #272727;
    --surface: var(--field-surface, var(--base)); }
  :host([data-theme=dark]) { color-scheme: dark; --base: #262626; --ink: #f7f7f7; }
  :host([hidden]), [hidden] { display: none !important; }
  button { box-sizing: border-box; display: grid; place-items: center; width: var(--size, 28px); height: var(--size, 28px);
    padding: 0; color: var(--ink); background: color-mix(in srgb, var(--surface) 94%, var(--ink));
    border: 1px solid color-mix(in srgb, var(--surface) 87%, var(--ink)); border-radius: 50%; cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease; }
  button:hover, button[data-state="done"], button[aria-busy="true"] {
    color: var(--ink); background: color-mix(in srgb, var(--surface) 85%, var(--ink));
    border-color: color-mix(in srgb, var(--surface) 77%, var(--ink));
  }
  button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  button svg { width: 15px; height: 15px; }
  button[aria-busy="true"] { cursor: progress; }
  .spinner { box-sizing: border-box; border-radius: 50%; border: 1.5px solid currentColor;
    border-right-color: transparent; width: 13px; height: 13px; animation: spin .65s linear infinite; }
  [data-state="done"] svg { animation: settle 220ms cubic-bezier(.2,.8,.2,1) both; }
  [data-state="done"] path { stroke-dasharray: 1; animation: draw 180ms ease-out both; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes settle { from { transform: scale(.76); opacity: .55; } to { transform: scale(1); opacity: 1; } }
  @keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  p { box-sizing: border-box; position: absolute; top: calc(100% + 6px); right: 0; width: max-content;
    max-width: var(--status-width, 234px); margin: 0; padding: 7px 10px;
    border: 1px solid color-mix(in srgb, var(--surface) 85%, var(--ink)); border-radius: 9px;
    background: var(--surface); color: var(--ink); font: 12px/1.4 system-ui, sans-serif;
    overflow-wrap: anywhere; box-shadow: 0 2px 8px #0002; pointer-events: none; animation: settle 140ms ease-out both; }
  :host([data-above]) p { top: auto; bottom: calc(100% + 6px); }
  p.visually-hidden { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); padding: 0; border: 0; overflow: hidden; }
  @media (prefers-reduced-motion: reduce) {
    *, [data-state="done"] svg, [data-state="done"] path { animation: none; transition: none; }
  }
`;
const svg = (path: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="${path}"/></svg>`;
const pencil = svg('m13.5 6.5 4 4M3 21l4.5-1 12-12a2.83 2.83 0 0 0-4-4l-12 12L3 21Zm4-16v5M4.5 7.5h5M19 14v6m-3-3h6');
const check = svg('m5 12 4 4L19 6');

export function writingPanel() {
  const host = document.createElement('div');
  host.dataset.dittoWriting = '';
  const root = host.attachShadow({ mode: 'closed' });
  const style = new CSSStyleSheet();
  style.replaceSync(css);
  root.adoptedStyleSheets = [style];
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'trigger';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  root.append(trigger, status);

  function show(state: 'ready' | 'busy' | 'done' | 'error', message = '') {
    trigger.dataset.state = state;
    trigger.innerHTML = state === 'busy' ? '<span class="spinner" aria-hidden="true"></span>' : state === 'done' ? check : pencil;
    trigger.setAttribute('aria-busy', String(state === 'busy'));
    trigger.setAttribute('aria-label', state === 'busy' ? 'Checking grammar' : 'Fix grammar');
    trigger.title = 'Fix grammar (Alt+Shift+G)';
    status.classList.toggle('visually-hidden', state !== 'error');
    status.textContent = message;
  }

  show('ready');
  return {
    host, trigger, show,
    theme({ theme, surface }: { theme: string; surface?: string }) {
      host.dataset.theme = theme;
      if (surface) host.style.setProperty('--field-surface', surface);
      else host.style.removeProperty('--field-surface');
    },
  };
}
