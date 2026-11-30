import { describe, expect, it } from 'vitest';
import { readProfile, updateProfile } from '../../src/platform/profile';
import type { FieldInput } from '../../src/domain/profile/profile';

function memory(initial?: unknown) {
  let data = initial;
  return { get: async () => ({ profile: data }), set: async (value: Record<string, unknown>) => { data = value.profile; } };
}
const field = (label: string, value: string, kind: FieldInput['kind'] = 'text', aliases: string[] = []): FieldInput => ({ label, value, kind, aliases });
describe('profile storage', () => {
  it('saves different fields with stable unique IDs and updates only the selected record', async () => {
    const storage = memory();
    for (const entry of [field('Name', 'Test Person'), field('Email', 'test@example.com', 'email'), field('GitHub', 'https://example.com'), field('Answer', 'First line\nSecond line', 'textarea')]) await updateProfile(storage, { type: 'save', field: entry });
    const before = await readProfile(storage);
    expect(new Set(before.fields.map(f => f.id)).size).toBe(4);
    const updated = await updateProfile(storage, { type: 'save', id: before.fields[0]!.id, field: field('Name', 'Other Person', 'text', ['Your name']) });
    expect(updated.fields[0]!.id).toBe(before.fields[0]!.id);
    expect(updated.fields.slice(1)).toEqual(before.fields.slice(1));
    await updateProfile(storage, { type: 'delete', id: before.fields[1]!.id });
    expect((await readProfile(storage)).fields.map(f => f.label)).toEqual(['Name', 'GitHub', 'Answer']);
  });
  it('rejects invalid inputs and conflicting labels and aliases without altering saved data', async () => {
    const storage = memory();
    await updateProfile(storage, { type: 'save', field: field('Name', 'Test', 'text', ['Your name']) });
    const before = await readProfile(storage);
    for (const candidate of [field('', 'value'), field('Empty', ' '), field('Email', 'bad', 'email'), field('Another', 'value', 'text', [' YOUR NAME ']), field('Duplicate', 'v', 'text', ['duplicate'])]) {
      await expect(updateProfile(storage, { type: 'save', field: candidate })).rejects.toThrow();
      expect(await readProfile(storage)).toEqual(before);
    }
  });
  it('rejects malformed or future data without resetting it', async () => {
    for (const data of [{ schemaVersion: 99, fields: [] }, { schemaVersion: 1, fields: [{}] }, null]) {
      const storage = memory(data);
      await expect(readProfile(storage)).rejects.toThrow(/invalid or from an unsupported version/);
      await expect(updateProfile(storage, { type: 'save', field: field('Name', 'Test') })).rejects.toThrow();
      expect((await storage.get()).profile).toEqual(data);
    }
  });
  it('propagates a failed write and keeps previous data', async () => {
    const storage = memory();
    await updateProfile(storage, { type: 'save', field: field('Name', 'Test') });
    const before = await readProfile(storage);
    const failed = { get: storage.get, set: async () => { throw new Error('Write failed'); } };
    await expect(updateProfile(failed, { type: 'save', field: field('Other', 'Value') })).rejects.toThrow('Write failed');
    expect(await readProfile(storage)).toEqual(before);
  });
});
