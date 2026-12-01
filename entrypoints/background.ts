import { z } from 'zod';
import { fieldInputSchema } from '../src/domain/profile/profile';
import { PROFILE_KEY, readProfile, updateProfile, type ProfileAction } from '../src/platform/profile';
import { reconnectWritingTabs } from '../src/platform/writing-tabs';
import { registerWriting } from '../src/platform/writing-worker';
import { registerAutofill } from '../src/platform/autofill-worker';
import { mergeBackup, parseBackup, MAX_BACKUP_BYTES } from '../src/domain/profile/backup';

const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('profile:read') }),
  z.object({ type: z.literal('profile:save'), id: z.uuid().optional(), field: fieldInputSchema }),
  z.object({ type: z.literal('profile:delete'), id: z.uuid() }),
  z.strictObject({ type: z.literal('profile:import'), mode: z.enum(['replace', 'merge']), raw: z.string().max(MAX_BACKUP_BYTES) }),
]);

export default defineBackground(() => {
  // Restrict local storage to extension pages and the worker where supported.
  const privateStorage = browser.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' })
    .then(() => true, () => false) ?? Promise.resolve(false);
  registerWriting(privateStorage);
  registerAutofill();
  reconnectWritingTabs();
  let queue: Promise<unknown> = Promise.resolve();
  browser.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== browser.runtime.id || !sender.url?.startsWith(browser.runtime.getURL(''))) return;
    const parsed = messageSchema.safeParse(message);
    if (!parsed.success) return;
    const request = parsed.data;
    const operation = queue.then(async () => {
      if (request.type === 'profile:read') return readProfile(browser.storage.local);
      if (request.type === 'profile:import') {
        const incoming = parseBackup(request.raw);
        const profile = request.mode === 'merge'
          ? mergeBackup(await readProfile(browser.storage.local), incoming) : incoming;
        await browser.storage.local.set({ [PROFILE_KEY]: profile });
        return profile;
      }
      const action: ProfileAction = request.type === 'profile:save'
        ? { type: 'save', id: request.id, field: request.field }
        : { type: 'delete', id: request.id };
      return updateProfile(browser.storage.local, action);
    });
    queue = operation.catch(() => {});
    return operation.then(profile => ({ ok: true, profile }), error => ({ ok: false, error: error instanceof Error && !('issues' in error) ? error.message : 'Could not save your information. Check the fields and try again.' }));
  });
});
