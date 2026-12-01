import { afterEach, expect, test, vi } from 'vitest';
import { correctGrammar } from '../../src/features/writing/groq';
import { MODELS } from '../../src/features/writing/contract';

const draft = 'hey Maya, i recieved 12 mesages.';
const revised = 'Hey Maya, I received 12 messages.';
const key = 'gsk_synthetic_test';
const result = (text: string, finish_reason = 'stop') =>
  Response.json({ choices: [{ message: { content: JSON.stringify({ text }) }, finish_reason }] });

afterEach(() => vi.unstubAllGlobals());

test('sends explicit text and fixed grammar instructions with header-only authentication', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(result(revised));
  vi.stubGlobal('fetch', fetcher);
  expect(await correctGrammar(draft, key, MODELS[0])).toEqual({ ok: true, text: revised });
  const [url, options] = fetcher.mock.calls[0]!;
  expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
  expect(options?.headers).toMatchObject({ Authorization: `Bearer ${key}` });
  const request = JSON.parse(String(options?.body));
  expect(request.messages).toEqual([{ role: 'system', content: expect.any(String) }, { role: 'user', content: draft }]);
  expect(request.messages[0].content).toContain('Check spelling independently');
  expect(request.messages[0].content).toContain('Preserve tone');
  expect(request.messages[0].content).toContain('remove any optional style edits');
  expect(options?.body).not.toContain(key);
  expect(options?.redirect).toBe('error');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('rejects blank text, oversized text and missing key before fetch', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  for (const input of ['   ', 'x'.repeat(4001)]) {
    expect(await correctGrammar(input, key, MODELS[0])).toEqual({ ok: false, code: 'input' });
  }
  expect(await correctGrammar(draft, '', MODELS[0])).toEqual({ ok: false, code: 'setup' });
  expect(fetcher).not.toHaveBeenCalled();
});

test.each([
  [401, 'auth'], [403, 'auth'], [429, 'limit'], [404, 'model'], [400, 'model'], [503, 'network'],
])('maps HTTP %i without retrying', async (status, code) => {
  const fetcher = vi.fn().mockResolvedValue(new Response(null, { status, headers: { 'retry-after': '45' } }));
  vi.stubGlobal('fetch', fetcher);
  expect(await correctGrammar(draft, key, MODELS[0])).toEqual({ ok: false, code, ...(status === 429 && { retryAfter: 45 }) });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('rejects invalid, empty, oversized or truncated model output and retains whitespace', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  for (const response of [Response.json([]), new Response('not JSON'), result(''), result('x'.repeat(4501)), result(revised, 'length')]) {
    fetcher.mockResolvedValueOnce(response);
    expect(await correctGrammar(draft, key, MODELS[0])).toEqual({ ok: false, code: 'response' });
  }
  fetcher.mockResolvedValueOnce(result(revised));
  expect(await correctGrammar(` \n${draft}\n`, key, MODELS[0])).toEqual({ ok: true, text: ` \n${revised}\n` });
});

test('handles offline, timeout and explicit cancellation', async () => {
  const fetcher = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError('offline')).mockImplementation((_url, init) =>
    new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })));
  vi.stubGlobal('fetch', fetcher);
  expect(await correctGrammar(draft, key, MODELS[0])).toEqual({ ok: false, code: 'network' });
  expect(await correctGrammar(draft, key, MODELS[0], undefined, 20)).toEqual({ ok: false, code: 'timeout' });
  const controller = new AbortController();
  const pending = correctGrammar(draft, key, MODELS[0], controller.signal);
  controller.abort();
  expect(await pending).toEqual({ ok: false, code: 'cancelled' });
  expect(fetcher).toHaveBeenCalledTimes(3);
});
