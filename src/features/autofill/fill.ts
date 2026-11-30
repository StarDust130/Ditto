import { eligible, type Control } from './detect';

const inputSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
const textareaSet = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;

export function writeValue(node: Control, value: string) {
  const set = node instanceof HTMLInputElement ? inputSet : textareaSet;
  set.call(node, value);
  node.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  node.dispatchEvent(new Event('change', { bubbles: true }));
}

export function accepts(node: Control, value: string) {
  if (!eligible(node) || node.value !== '' || !value) return false;
  if (node.maxLength >= 0 && value.length > node.maxLength) return false;
  if (node.minLength >= 0 && value.length < node.minLength) return false;
  const probe = node.cloneNode(false) as Control;
  probe.value = value;
  return probe.value === value && probe.validity.valid;
}

export type Applied = { node: Control; value: string };

export function undoFields(fields: readonly Applied[]) {
  const attempted: Control[] = [];
  for (const { node, value } of fields) {
    if (eligible(node) && node.value === value) {
      writeValue(node, '');
      attempted.push(node);
    }
  }
  return attempted;
}
