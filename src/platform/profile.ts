import { emptyProfile, profileSchema, validateField, type FieldInput, type Profile } from '../domain/profile/profile';
export const PROFILE_KEY = 'profile';
export interface ProfileStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}
export async function readProfile(storage: ProfileStorage): Promise<Profile> {
  const value = (await storage.get(PROFILE_KEY))[PROFILE_KEY];
  if (value === undefined) return emptyProfile();
  const result = profileSchema.safeParse(value);
  if (!result.success) throw new Error('Your saved information is invalid or from an unsupported version. It has not been changed.');
  return result.data;
}
export type ProfileAction = { type: 'save'; id?: string; field: FieldInput } | { type: 'delete'; id: string };
export async function updateProfile(storage: ProfileStorage, action: ProfileAction): Promise<Profile> {
  const profile = await readProfile(storage);
  const fields = [...profile.fields];
  if (action.type === 'delete') {
    const index = fields.findIndex(field => field.id === action.id);
    if (index < 0) throw new Error('This field no longer exists.');
    fields.splice(index, 1);
  } else {
    const index = action.id ? fields.findIndex(field => field.id === action.id) : -1;
    if (action.id && index < 0) throw new Error('This field no longer exists.');
    const field = validateField(action.field, fields, action.id);
    const saved = { ...field, id: action.id ?? crypto.randomUUID(), updatedAt: new Date().toISOString() };
    if (index < 0) fields.push(saved); else fields[index] = saved;
  }
  const next = profileSchema.parse({ schemaVersion: 1, fields });
  await storage.set({ [PROFILE_KEY]: next });
  return next;
}
