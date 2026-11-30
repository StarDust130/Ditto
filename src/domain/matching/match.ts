import { normalizeLabel } from '../profile/normalize';
import type { SavedField } from '../profile/profile';
import { autocompleteKeys, canonicalKey, githubUsername, isQualified, isSensitive, type CanonicalKey } from './fields';

export interface FieldMetadata {
  label?: string;
  name?: string;
  id?: string;
  placeholder?: string;
  autocomplete?: string;
  type?: string;
  hidden?: boolean;
}

type NoMatchReason = 'sensitive' | 'unsupported' | 'conflict' | 'ambiguous' | 'incompatible' | 'missing';
export type MatchResult =
  | { status: 'match'; reason: 'autocomplete' | 'exact' | 'synonym' | 'github-profile'; fieldId: string; key?: CanonicalKey; value: string }
  | { status: 'review'; reason: 'name-part'; sourceFieldId: string; key: 'given-name' | 'family-name'; suggestedValue: string }
  | { status: 'skip'; reason: NoMatchReason };

const supportedTypes = new Set(['text', 'textarea', 'email', 'tel', 'url', 'number', 'date']);
const semanticTypes: Partial<Record<CanonicalKey, string>> = { email: 'email', phone: 'tel', 'github-url': 'url' };
const skip = (reason: NoMatchReason): MatchResult => ({ status: 'skip', reason });

function compatible(field: SavedField, type: string, key?: CanonicalKey): boolean {
  const semanticType = key && semanticTypes[key];
  const generic = ['text', 'textarea'];
  if (key && !semanticType && !generic.includes(field.kind)) return false;
  if (semanticType && !generic.includes(field.kind) && field.kind !== semanticType) return false;
  if (semanticType === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) return false;
  if (semanticType === 'tel' && !/^\+?[\d ().-]+$/.test(field.value)) return false;
  if (semanticType === 'url' && !githubUsername(field.value)) return false;
  return generic.includes(type) || field.kind === type || semanticType === type;
}

export function matchField(metadata: FieldMetadata, fields: readonly SavedField[]): MatchResult {
  const { label = '', name = '', id = '', placeholder = '', hidden } = metadata;
  const type = (metadata.type ?? 'text').trim().toLowerCase();
  const autocomplete = (metadata.autocomplete ?? '').trim().toLowerCase();
  const tokens = autocomplete.split(/\s+/).filter(Boolean);
  if (hidden || type === 'hidden' || [type, label, name, id, placeholder, ...tokens].some(isSensitive)) return skip('sensitive');
  if (!supportedTypes.has(type)) return skip('unsupported');

  const token = tokens.at(-1) ?? '';
  const keyFromAutocomplete = autocompleteKeys.get(token);
  if (!keyFromAutocomplete && token && !['on', 'off', 'url'].includes(token)) return skip('unsupported');
  if (tokens.slice(0, -1).some(part => !/^section-[\w-]+$/.test(part) ||
    isQualified(normalizeLabel(part)))) return skip('conflict');
  if (token === 'url' && !['text', 'textarea', 'url'].includes(type)) return skip('conflict');

  const normalized = normalizeLabel(label);
  const keyFromLabel = canonicalKey(label);
  const key = keyFromAutocomplete ?? keyFromLabel;
  if (key && [name, id].some(value => {
    const hint = canonicalKey(value);
    return hint && hint !== key;
  })) return skip('conflict');
  if (keyFromAutocomplete && ((normalized && keyFromLabel !== keyFromAutocomplete) ||
      [name, id, placeholder].some(value => isQualified(normalizeLabel(value))))) return skip('conflict');
  if (token === 'url' && key && key !== 'github-url') return skip('conflict');
  if (key && !['text', 'textarea'].includes(type) && semanticTypes[key] !== type) return skip('incompatible');
  if (key && [name, id, placeholder].some(value => isQualified(normalizeLabel(value)))) return skip('conflict');

  const usable = fields.filter(field => field.value.trim() && ![field.label, ...field.aliases].some(isSensitive));
  const exact = normalized ? usable.filter(field =>
    normalizeLabel(field.label) === normalized ||
    (!isQualified(normalized) && field.aliases.some(alias => normalizeLabel(alias) === normalized))) : [];
  const semantic = key ? usable.filter(field => canonicalKey(field.label) === key) : [];
  if (exact.length > 1) return skip('ambiguous');
  const [exactField] = exact;
  if (exactField && key && (isQualified(normalizeLabel(exactField.label)) ||
      (canonicalKey(exactField.label) && canonicalKey(exactField.label) !== key))) return skip('conflict');
  if (keyFromAutocomplete && exactField && semantic.some(field => field.id !== exactField.id)) return skip('conflict');
  const candidates = keyFromAutocomplete && semantic.length ? semantic : exact.length ? exact : semantic;
  if (candidates.length > 1) return skip('ambiguous');
  const [candidate] = candidates;
  if (candidate) {
    if (!compatible(candidate, type, key)) return skip('incompatible');
    const reason = keyFromAutocomplete ? 'autocomplete' : exact.length ? 'exact' : 'synonym';
    return { status: 'match', reason, fieldId: candidate.id, key, value: candidate.value };
  }

  if (key === 'github-username' || key === 'given-name' || key === 'family-name') {
    const sourceKey = key === 'github-username' ? 'github-url' : 'full-name';
    const sources = usable.filter(field => canonicalKey(field.label) === sourceKey);
    if (sources.length > 1) return skip('ambiguous');
    const [source] = sources;
    if (!source) return skip('missing');
    if (key === 'github-username') {
      const value = githubUsername(source.value);
      if (value && compatible(source, 'url', sourceKey)) {
        return { status: 'match', reason: 'github-profile', fieldId: source.id, key, value };
      }
    } else if (source.kind === 'text') {
      const parts = source.value.trim().split(/\s+/);
      const suggestedValue = key === 'given-name' ? parts[0] : parts.length > 1 ? parts.at(-1) : undefined;
      if (suggestedValue) return { status: 'review', reason: 'name-part', sourceFieldId: source.id, key, suggestedValue };
    }
  }
  return skip('missing');
}
