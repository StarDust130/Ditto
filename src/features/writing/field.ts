import { isSensitive } from '../../domain/matching/fields';
import { normalizeLabel } from '../../domain/profile/normalize';
import { fieldSignals, type Control } from '../autofill/detect';
import { writeValue } from '../autofill/fill';

const editable = '[contenteditable=""], [contenteditable="true" i], [contenteditable="plaintext-only" i]';
const excluded = /\b(first name|last name|full name|family name|given name|middle name|username|user name|email|e mail|phone|telephone|mobile|address|zip|postal|search|website|url|passport|tax id|date of birth|birth date|token|credential|pin|ssn)\b/;
const blocked = 'dialog:not([open]), [role="search"], [hidden], [inert], [aria-disabled="true"], [aria-readonly="true"]';
const richContent = ':not(p, div, br, span), [style], [contenteditable], [data-mention]';

export type WritingField = Control | HTMLElement;

export function isNative(node: WritingField): node is Control {
  return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;
}

export function writingField(target: EventTarget | null): WritingField | undefined {
  if (!(target instanceof HTMLElement)) return;
  const node = isNative(target) ? target : target.isContentEditable ? target.closest<HTMLElement>(editable) : null;
  if (!node?.isConnected || node.closest(blocked) || !node.getClientRects().length) return;
  // The live chat uses a textarea and may expose it as a search/combo box or render its text separately.
  const deepSeek = location.hostname === 'chat.deepseek.com' && node instanceof HTMLTextAreaElement &&
    node.matches('#chat-input, [placeholder="Message DeepSeek" i]');
  if ((!deepSeek && (node.closest('[aria-hidden="true"]') || node.matches('[role="searchbox"], [role="combobox"], [list]'))) ||
      !node.checkVisibility({ checkOpacity: !deepSeek, checkVisibilityCSS: true })) return;
  if (node.getAttribute('inputmode') && !['text', 'none'].includes(node.inputMode)) return;

  const signals = isNative(node)
    ? fieldSignals(node, new URL(location.href))
    : {
      id: node.id, name: node.getAttribute('name'), placeholder: node.getAttribute('data-placeholder'),
      aria: node.getAttribute('aria-label'),
      labelled: node.getAttribute('aria-labelledby')?.split(/\s+/)
        .map(id => node.ownerDocument.getElementById(id)?.textContent).join(' '),
      autocomplete: node.getAttribute('autocomplete'),
    };
  if (isNative(node) && (!['text', 'textarea'].includes(node.type) || node.readOnly || node.matches(':disabled'))) return;
  const { autocomplete, ...labels } = signals;
  if (deepSeek && labels.name?.trim().toLowerCase() === 'search') delete labels.name;
  if (autocomplete && !['on', 'off'].includes(autocomplete.toLowerCase())) return;
  if (Object.values(labels).some(value => value && (isSensitive(value) || excluded.test(normalizeLabel(value)) ||
      /^(?:your |legal |applicant )?name$/i.test(normalizeLabel(value))))) return;
  return node;
}

export const hasText = (node: WritingField) => Boolean((isNative(node) ? node.value : node.textContent)?.trim());
export const readText = (node: WritingField) => isNative(node) ? node.value : node.innerText;

type Draft = { node: WritingField; original: string; text: string } & (
  { native: { start: number; end: number } } | { range: Range; selectedText?: string }
);

export function captureDraft(node: WritingField): Draft | undefined {
  const original = readText(node);
  if (isNative(node)) {
    const start = node.selectionStart ?? 0;
    const end = node.selectionEnd ?? start;
    const native = start !== end ? { start, end } : { start: 0, end: original.length };
    return { node, original, native, text: original.slice(native.start, native.end) };
  }

  // Preserve attachments, formatting and widget nodes by limiting replacement to ordinary prose.
  if (node.querySelector(richContent)) return;
  const selection = node.ownerDocument.getSelection();
  if (selection?.rangeCount && !selection.isCollapsed) {
    const range = selection.getRangeAt(0);
    if (!node.contains(range.startContainer) || !node.contains(range.endContainer)) return;
    return { node, original, range: range.cloneRange(), selectedText: range.toString(), text: selection.toString() };
  }
  const range = node.ownerDocument.createRange();
  range.selectNodeContents(node);
  return { node, original, range, text: original };
}

export function draftIsCurrent(draft: Draft) {
  return writingField(draft.node) === draft.node && readText(draft.node) === draft.original;
}

export function replaceDraft(draft: Draft, revised: string) {
  const { node, original } = draft;
  if (!draftIsCurrent(draft)) return false;
  if ('native' in draft && isNative(node)) {
    const { start, end } = draft.native;
    const value = original.slice(0, start) + revised + original.slice(end);
    const probe = node.cloneNode(false) as Control;
    probe.value = value;
    if (probe.value !== value || (node.maxLength >= 0 && value.length > node.maxLength) ||
        probe.validity.patternMismatch || (node.minLength >= 0 && value.length < node.minLength)) return false;
    node.setSelectionRange(start, end);
    // In Chromium this sends an input event and keeps the change in the editor's undo history.
    if (!node.ownerDocument.execCommand('insertText', false, revised) && node.value === original) writeValue(node, value);
    if (node.value !== value) return false;
    node.setSelectionRange(start + revised.length, start + revised.length);
    return true;
  }

  if (!('range' in draft) || node.querySelector(richContent)) return false;
  const { range, selectedText } = draft;
  const selection = node.ownerDocument.getSelection();
  if (!selection || !node.contains(range.startContainer) || !node.contains(range.endContainer) ||
      (selectedText !== undefined && range.toString() !== selectedText)) return false;
  if (selectedText === undefined) range.selectNodeContents(node);
  selection.removeAllRanges();
  selection.addRange(range);
  // A browser edit updates the website editor's own state through input events.
  return node.ownerDocument.execCommand('insertText', false, revised);
}
