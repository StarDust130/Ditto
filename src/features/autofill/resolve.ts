import { matchField } from '../../domain/matching/match';
import type { Profile } from '../../domain/profile/profile';
import type { DetectedField } from './detect';

export function resolveGroup(fields: readonly DetectedField[], profile: Profile) {
  const matches = fields.flatMap(field => {
    const result = matchField(field, profile.fields);
    return result.status === 'match' ? [{ field, result }] : [];
  });
  // The same answer may appear more than once in a form. Keep a unique
  // strongest match, or skip all tied destinations for that answer.
  const priority = { autocomplete: 3, exact: 2, synonym: 1, 'github-profile': 1 };
  const candidates = new Map<string, typeof matches>();
  for (const match of matches) {
    const derived = match.result.reason === 'github-profile';
    const key = JSON.stringify([match.result.fieldId, derived]);
    const peers = candidates.get(key) ?? [];
    peers.push(match);
    candidates.set(key, peers);
  }
  return Array.from(candidates.values()).flatMap(peers => {
    peers.sort((a, b) => priority[b.result.reason] - priority[a.result.reason]);
    const [first, second] = peers;
    if (!first || (second && priority[first.result.reason] === priority[second.result.reason])) return [];
    return [{ fieldId: first.field.fieldId, value: first.result.value }];
  });
}
