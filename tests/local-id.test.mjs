import test from 'node:test';
import assert from 'node:assert/strict';
import { localId } from '../lib/local-id.ts';

test('local references support browsers that expose random bytes without randomUUID', () => {
  const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
  assert.match(localId(), uuid);
  const fallback = { getRandomValues: crypto.getRandomValues.bind(crypto) };
  const ids = new Set(Array.from({ length: 100 }, () => localId(fallback)));
  assert.equal(ids.size, 100);
  for (const id of ids) assert.match(id, uuid);
  assert.equal(localId({ getRandomValues: (arr) => arr.fill(255) }), 'ffffffff-ffff-4fff-bfff-ffffffffffff');
});
