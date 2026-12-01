import type { Appearance } from '../platform/appearance';

function darkColor(color: string): boolean | undefined {
  const rgb = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(color);
  if (!rgb || (rgb[4] !== undefined && Number(rgb[4]) < 0.95)) return;
  return 0.2126 * Number(rgb[1]) + 0.7152 * Number(rgb[2]) + 0.0722 * Number(rgb[3]) < 128;
}

function darkBackground(element: Element | null) {
  return element ? darkColor(getComputedStyle(element).backgroundColor) : undefined;
}

export function fieldTheme(field: HTMLElement, appearance: Appearance) {
  if (appearance === 'light' || appearance === 'dark') return { theme: appearance };
  for (let node: Element | null = field; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (Number(style.opacity) === 0) continue;
    const surface = style.backgroundColor;
    const dark = darkColor(surface);
    if (dark !== undefined) return { theme: dark ? 'dark' : 'light', surface };
  }
  return { theme: pageTheme(appearance) };
}

export function pageTheme(appearance?: Appearance) {
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  const explicit = scheme === 'dark' || scheme === 'light' ? scheme === 'dark' : undefined;
  const dark = explicit ?? darkBackground(document.body) ?? darkBackground(document.documentElement) ??
    matchMedia('(prefers-color-scheme: dark)').matches;
  return appearance && appearance !== 'auto' ? appearance : dark ? 'dark' : 'light';
}
