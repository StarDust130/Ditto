import { expect, test } from 'vitest';
import { recentActivity } from '../../src/features/writing/activity';

test('activity drops old, future and malformed entries and bounds its size', () => {
  const now = 4_000_000;
  expect(recentActivity([{ time: 1, code: 'sent' }, { time: now + 1, code: 'sent' }, { time: now, code: 'corrected' }], now))
    .toEqual([{ time: now, code: 'corrected' }]);
  expect(recentActivity([{ time: now, code: 'sent', text: 'private' }], now)).toEqual([]);
  expect(recentActivity(Array.from({ length: 150 }, () => ({ time: now, code: 'sent' })), now)).toHaveLength(100);
});

test('request identifiers are valid and distinct without depending on secure-context randomUUID', async () => {
  const { createRequestId } = await import('../../src/features/writing/activity');
  const first = createRequestId();
  const second = createRequestId();
  expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(first).not.toBe(second);
});
