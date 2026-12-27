import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDay } from './format';

test('formatDay shows the same day in every time zone', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['Pacific/Kiritimati', 'UTC', 'Pacific/Pago_Pago']) {
      process.env.TZ = zone;
      assert.equal(formatDay('2026-12-27', 'en'), 'Sun, Dec 27, 2026', zone);
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
