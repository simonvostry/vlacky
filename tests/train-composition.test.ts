import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPieces } from '../src/lib/train-composition';

test('train allocation respects piece order, availability and uniqueness', () => {
  const available = [1, 3, 7];
  assert.deepEqual(selectPieces(available, 2), [1, 3]);
  assert.deepEqual(selectPieces(available, 2, [7, 1]), [7, 1]);
  assert.equal(selectPieces(available, 2, [1, 1]), null);
  assert.equal(selectPieces(available, 2, [3, 2]), null);
  assert.equal(selectPieces(available, 4), null);
});
