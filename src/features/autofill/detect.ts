import type { FieldMetadata } from '../../domain/matching/match';
import { canonicalKey, isQualified, isSensitive } from '../../domain/matching/fields';
import { normalizeLabel } from '../../domain/profile/normalize';

export type Control = HTMLInputElement | HTMLTextAreaElement;
export type DetectedField = FieldMetadata & { fieldId: string };
export type DetectedGroup = { groupId: string; title: string; fields: DetectedField[] };

const types = new Set(['text', 'email', 'tel', 'url', 'number', 'date', 'textarea']);
const clip = (text?: string | null) => text?.trim().replace(/\s+/g, ' ').slice(0, 300) || undefined;
const meaningful = (text?: string) => text && /\p{L}/u.test(text) &&
  !/^(?:field|input|entry|question|react|mui|radix)[_.:\s-]*\d|^:r\w+:$|^[a-f\d]{12,}$/i.test(text);

export function eligible(node: Element): node is Control {
  if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) ||
      !node.isConnected || !types.has(node.type) || node.readOnly || node.matches(':disabled') ||
      node.closest('[hidden], [inert], [aria-hidden="true"]') || !node.getClientRects().length) return false;
  return node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
}

function referencedLabel(node: Element) {
  return clip(node.getAttribute('aria-labelledby')?.trim().split(/\s+/)
    .map(id => node.ownerDocument.getElementById(id)?.textContent ?? '').join(' '));
}

function googleQuestion(node: Control, url: URL): Element | null {
  if (url.hostname !== 'docs.google.com' || !url.pathname.startsWith('/forms/') ||
      !['text', 'email', 'tel', 'url', 'textarea'].includes(node.type)) return null;
  return node.closest('[role="listitem"]');
}

export function formScope(node: Control, url: URL): Element {
  // Ashby submits this container with JavaScript and does not use a native form.
  const ashby = url.hostname === 'jobs.ashbyhq.com' ? node.closest('.ashby-application-form-container') : null;
  return node.form ?? node.closest('[role="form"]') ?? ashby ??
    googleQuestion(node, url)?.closest('[role="list"]') ?? node;
}

export function fieldSignals(node: Control, url: URL) {
  const name = clip(node.name);
  const id = clip(node.id);
  const placeholder = clip(node.placeholder);
  const autocomplete = clip(node.autocomplete);
  const labelled = clip(Array.from(node.labels ?? [], label => label.textContent).join(' '));
  const question = googleQuestion(node, url);
  const heading = clip(question?.querySelector('[role="heading"], h1, h2, h3')?.textContent);
  const aria = referencedLabel(node) ?? clip(node.getAttribute('aria-label'));
  return { name, id, placeholder, autocomplete, labelled, aria, heading };
}

export function metadata(node: Control, url: URL): FieldMetadata | undefined {
  const { name, id, placeholder, autocomplete, labelled, aria, heading } = fieldSignals(node, url);
  if ([name, id, placeholder, autocomplete, labelled, aria, heading].some(value => value && isSensitive(value))) return;
  const label = labelled ?? heading ?? aria ?? (meaningful(name) ? name : undefined) ??
    (meaningful(placeholder) && !/^(your answer|short answer|enter text)$/i.test(placeholder!) ? placeholder : undefined) ??
    (meaningful(id) ? id : undefined);
  if (!label && !autocomplete) return;
  const primaryKey = label && canonicalKey(label);
  if ([labelled, heading, aria].some(value => {
    if (!value || value === label) return false;
    const key = canonicalKey(value);
    return isQualified(normalizeLabel(value)) || Boolean(primaryKey && key && key !== primaryKey);
  })) return;
  return { label, name, id, placeholder, autocomplete, type: node.type };
}

export function createDetector() {
  const ids = new WeakMap<Element, string>();
  let nextId = 0;
  const identify = (node: Element) => {
    let id = ids.get(node);
    if (!id) {
      id = String(++nextId);
      ids.set(node, id);
    }
    return id;
  };

  return function scan(root: Document, url: URL, emptyOnly = true) {
    const controls = new Map<string, Control>();
    const groups = new Map<Element, DetectedGroup>();
    for (const node of root.querySelectorAll('input, textarea')) {
      if (controls.size >= 500) break;
      if (!eligible(node) || (emptyOnly && node.value !== '')) continue;
      const details = metadata(node, url);
      if (!details) continue;
      const scope = formScope(node, url);
      let group = groups.get(scope);
      if (!group) {
        group = {
          groupId: identify(scope),
          title: clip(scope.getAttribute('aria-label')) ?? referencedLabel(scope) ??
            (scope === node ? 'Individual field' : scope.matches('.ashby-application-form-container') ? 'Application' : 'Form'),
          fields: [],
        };
        groups.set(scope, group);
      }
      const fieldId = identify(node);
      controls.set(fieldId, node);
      group.fields.push({ ...details, fieldId });
    }
    return { groups: Array.from(groups.values()), controls };
  };
}
