import { describe, expect, it, vi } from 'vitest';
import { parseAppearance, readAppearance, writeAppearance } from '../../src/platform/appearance';

describe('appearance preference', () => {
  it('defaults unknown values to auto', () => {
    for (const value of [undefined, null, 'system', {}, 1]) expect(parseAppearance(value)).toBe('auto');
    expect(parseAppearance('light')).toBe('light');
    expect(parseAppearance('dark')).toBe('dark');
  });
  it('persists and reads an explicit preference', async () => {
    const data: Record<string, unknown> = {};
    const storage = { get: vi.fn(async () => ({ ...data })), set: vi.fn(async (items: Record<string, unknown>) => { Object.assign(data, items); }) };
    await writeAppearance(storage, 'dark');
    expect(await readAppearance(storage)).toBe('dark');
    await writeAppearance(storage, 'light');
    expect(await readAppearance(storage)).toBe('light');
  });
  it('propagates storage failures', async () => {
    const storage = { get: vi.fn().mockRejectedValue(new Error('read')), set: vi.fn().mockRejectedValue(new Error('write')) };
    await expect(readAppearance(storage)).rejects.toThrow('read');
    await expect(writeAppearance(storage, 'light')).rejects.toThrow('write');
  });
});
