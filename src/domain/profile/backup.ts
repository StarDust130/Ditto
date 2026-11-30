import { profileSchema, validateField, type Profile } from './profile';

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export function parseBackup(raw: string): Profile {
  if (new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES) throw new Error('Backup exceeds 10 MB.');
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const parsed = profileSchema.safeParse(data);
  if (!parsed.success) throw new Error('This backup is invalid or uses an unsupported version.');
  validateBackupFields(parsed.data);
  return parsed.data;
}

export function validateBackupFields(profile: Profile) {
  const ids = new Set<string>();
  const prior: Profile['fields'] = [];
  for (const field of profile.fields) {
    if (ids.has(field.id)) throw new Error('This backup contains duplicate field IDs.');
    validateField(field, prior);
    ids.add(field.id);
    prior.push(field);
  }
}

export function mergeBackup(current: Profile, incoming: Profile): Profile {
  const fields = [...current.fields];
  const known = new Map(fields.map(field => [field.id, field]));
  for (const field of incoming.fields) {
    const existing = known.get(field.id);
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(field)) {
        throw new Error('A saved field has changed since this backup. Choose Replace to restore the backup instead.');
      }
    } else {
      validateField(field, fields);
      fields.push(field);
    }
  }
  if (fields.length > 500) throw new Error('The combined profile would exceed 500 fields.');
  return { schemaVersion: 1, fields };
}
