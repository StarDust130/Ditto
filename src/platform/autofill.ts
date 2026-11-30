import { z } from 'zod';

export const AUTOFILL_KEY = 'autofill';
const settingsSchema = z.object({ enabled: z.boolean() });
export type AutofillSettings = z.infer<typeof settingsSchema>;

export async function getAutofillSettings(): Promise<AutofillSettings> {
  const result = settingsSchema.safeParse((await browser.storage.local.get(AUTOFILL_KEY))[AUTOFILL_KEY]);
  return result.success ? result.data : { enabled: true };
}

const id = z.string().regex(/^\d{1,8}$/);
const hint = z.string().max(300).optional();
const details = z.strictObject({
  fieldId: id,
  label: hint, name: hint, id: hint, placeholder: hint, autocomplete: hint,
  type: z.enum(['text', 'textarea', 'email', 'tel', 'url', 'number', 'date']),
});
const groups = z.array(z.strictObject({
  groupId: id, fields: z.array(details).min(1).max(500),
})).max(500).refine(groups => {
  const ids = groups.flatMap(group => group.fields.map(field => field.fieldId));
  return ids.length <= 500 && new Set(ids).size === ids.length &&
    new Set(groups.map(group => group.groupId)).size === groups.length;
});

export const scanRequest = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('autofill:state'), href: z.string().max(8192) }),
  z.strictObject({ type: z.literal('autofill:match'), href: z.string().max(8192), groups }),
  z.strictObject({
    type: z.literal('autofill:fill'), href: z.string().max(8192),
    offerId: z.uuid(), groupId: id, fields: z.array(details).min(1).max(500)
      .refine(fields => new Set(fields.map(field => field.fieldId)).size === fields.length),
  }),
]);
export type MatchGroup = { groupId: string; fieldIds: string[] };
export type FillValue = { fieldId: string; value: string };
export type AutofillState = { allowed: boolean; appearance?: 'auto' | 'dark' | 'light' };

export type ToolbarRequest =
  | { type: 'autofill:toolbar-status' }
  | { type: 'autofill:toolbar-undo' }
  | { type: 'autofill:toolbar-fill'; selection?: { groupId: string; offerId: string } };

export type ToolbarFillResult =
  | { status: 'filled' }
  | { status: 'choose'; offerId: string; groups: { groupId: string; title: string; count: number }[] }
  | { status: 'empty' | 'stale' | 'unavailable' };
