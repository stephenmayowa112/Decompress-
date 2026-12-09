import test from 'node:test';
import assert from 'node:assert/strict';
import { fromDatabase, toDatabase } from '../src/lib/supabase/transforms.ts';

test('Invoice issue timestamp maps to and from the database column', () => {
  const timestamp = '2026-12-08T20:00:00.000Z';

  assert.deepEqual(toDatabase({ issuedAtUtc: timestamp }), { issued_at: timestamp });
  assert.deepEqual(fromDatabase({ issued_at: timestamp }), { issuedAtUtc: timestamp });
});
