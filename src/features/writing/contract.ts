export const MAX_DRAFT = 4000;
export const MODELS = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b'] as const;
export type Model = typeof MODELS[number];
export const WRITING_SETTINGS_KEY = 'writing-settings';
export const WRITING_PORT = 'writing:correct';

export type Revision =
  | { ok: true; text: string }
  | { ok: false; code: 'setup' | 'input' | 'auth' | 'limit' | 'model' | 'timeout' | 'network' | 'response' | 'cancelled'; retryAfter?: number };

export const errors: Record<Extract<Revision, { ok: false }>['code'], string> = {
  setup: 'Enable writing and save your Groq key in Ditto settings.',
  input: 'Select up to 4,000 characters of text to check.',
  auth: 'Groq refused access. Check your API key and model access in Ditto settings.',
  limit: 'Groq’s usage limit was reached. Try again later.',
  model: 'Groq could not use this model. Choose another in Ditto settings.',
  timeout: 'The grammar check took too long. Try again.',
  network: 'Could not reach Groq. Check your connection and try again.',
  response: 'Groq did not return a usable correction. Your draft is unchanged.',
  cancelled: 'The grammar check was cancelled.',
};

export function validDraft(text: string) {
  return text.length <= MAX_DRAFT && /\p{L}/u.test(text);
}
