export type Appearance = 'auto' | 'light' | 'dark';
export const APPEARANCE_KEY = 'appearance';

export function parseAppearance(value: unknown): Appearance {
  return value === 'light' || value === 'dark' ? value : 'auto';
}

export interface AppearanceStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export async function readAppearance(storage: AppearanceStorage): Promise<Appearance> {
  return parseAppearance((await storage.get(APPEARANCE_KEY))[APPEARANCE_KEY]);
}

export async function writeAppearance(storage: AppearanceStorage, value: Appearance): Promise<void> {
  await storage.set({ [APPEARANCE_KEY]: value });
}
