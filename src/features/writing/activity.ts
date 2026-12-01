import { z } from 'zod';

export const ACTIVITY_KEY = 'writing-activity';
export const activityCode = z.enum([
  'sent', 'corrected', 'unchanged', 'unsupported', 'no-focus', 'input', 'setup',
  'auth', 'limit', 'model', 'timeout', 'network', 'response', 'cancelled', 'changed', 'rejected',
]);
export type ActivityCode = z.infer<typeof activityCode>;
export const activitySchema = z.array(z.strictObject({
  time: z.number().finite(), code: activityCode,
  requestId: z.uuid().optional(), sent: z.boolean().optional(),
  model: z.string().max(80).optional(), durationMs: z.number().nonnegative().optional(),
  retryAfter: z.number().positive().optional(),
}));
export type Activity = z.infer<typeof activitySchema>;
export const activityLabels: Record<ActivityCode, string> = {
  sent: 'Request sent', corrected: 'Corrected', unchanged: 'No changes needed',
  unsupported: 'Unsupported field or formatting', 'no-focus': 'Focus a writing field',
  input: 'Empty or oversized draft', setup: 'Writing disabled or key missing',
  auth: 'Key or access refused', limit: 'Groq usage limit', model: 'Request or model rejected',
  timeout: 'Request timed out', network: 'Connection failed', response: 'Invalid response',
  cancelled: 'Check cancelled', changed: 'Draft changed', rejected: 'Editor rejected correction',
};

export function recentActivity(value: unknown, now = Date.now()): Activity {
  const parsed = activitySchema.safeParse(value);
  return parsed.success ? parsed.data.filter(row => row.time > now - 3_600_000 && row.time <= now).slice(-100) : [];
}

export const activityHelp: Record<ActivityCode, string> = {
  sent: 'A grammar request was sent to Groq. Waiting for the result.',
  corrected: 'The correction was applied to your focused draft.',
  unchanged: 'Groq returned the same text. No edit was necessary.',
  unsupported: 'Focus a supported plain text field. Complex formatting and attachments are skipped.',
  'no-focus': 'The editor lost focus before the correction could be applied.',
  input: 'Use a draft with letters and at most 4,000 characters.',
  setup: 'Enable Writing and save your Groq key in settings.',
  auth: 'Check your API key and model access in Writing settings.',
  limit: 'Groq reached a usage limit. Wait for the cooldown before trying again.',
  model: 'Groq rejected the request or could not find the model. Try another model in Writing settings. This label alone cannot identify the exact cause.',
  timeout: 'Groq did not finish within 15 seconds. Try again later.',
  network: 'The connection to Groq failed. Check your internet connection.',
  response: 'Groq returned an empty, invalid, or unfinished correction.',
  cancelled: 'The check was cancelled before a result could be applied.',
  changed: 'Your draft changed while the check was running. The newer draft was kept.',
  rejected: 'The editor did not accept the correction, or its length rules prevented it.',
};
export const activityTone = (code: ActivityCode) =>
  ['corrected', 'unchanged'].includes(code) ? 'success' :
    ['auth', 'model', 'timeout', 'network', 'response', 'rejected'].includes(code) ? 'error' :
      code === 'sent' ? 'pending' : 'warning';

export function createRequestId() {
  // randomUUID is unavailable on ordinary HTTP pages; getRandomValues works there.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 15) | 64;
  bytes[8] = (bytes[8]! & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}
