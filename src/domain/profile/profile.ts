import { z } from 'zod';

const trimmed = (max: number) => z.string().trim().min(1, 'Required').max(max);
export const fieldInputSchema = z.object({
  label: trimmed(100),
  value: trimmed(10000),
  kind: z.enum(['text', 'email', 'tel', 'url', 'textarea', 'number', 'date']),
  aliases: z.array(trimmed(100)).max(30),
}).superRefine((field, ctx) => {
  if (field.kind === 'email' && !z.email().safeParse(field.value).success) {
    ctx.addIssue({ code: 'custom', path: ['value'], message: 'Enter a valid email address.' });
  }
});
export const savedFieldSchema = fieldInputSchema.and(z.object({ id: z.uuid(), updatedAt: z.iso.datetime() }));
export const profileSchema = z.object({ schemaVersion: z.literal(1), fields: z.array(savedFieldSchema).max(500) });
export type FieldInput = z.infer<typeof fieldInputSchema>;
export type SavedField = z.infer<typeof savedFieldSchema>;
export type Profile = z.infer<typeof profileSchema>;
export const emptyProfile = (): Profile => ({ schemaVersion: 1, fields: [] });
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

export function validateField(input: unknown, fields: SavedField[], editingId?: string): FieldInput {
  const field = fieldInputSchema.parse(input);
  const names = [field.label, ...field.aliases].map(normalize);
  if (new Set(names).size !== names.length || fields.some(existing => existing.id !== editingId && [existing.label, ...existing.aliases].some(name => names.includes(normalize(name))))) {
    throw new Error('Labels and aliases must be unique across your information.');
  }
  return field;
}
