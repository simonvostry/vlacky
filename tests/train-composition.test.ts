import test from 'node:test';
import assert from 'node:assert/strict';
import { formatTrainLength, selectPieces } from '../src/lib/train-composition';

test('train length includes each physical piece and marks incomplete measurements', () => {
  assert.equal(formatTrainLength([105, 165.5, 165.5]), '43,6 cm');
  assert.equal(formatTrainLength([105, null, 165.5]), 'min. 27,05 cm');
  assert.equal(formatTrainLength([null]), 'Délka neznámá');
  assert.equal(formatTrainLength([]), null);
});

test('train allocation respects piece order, availability and uniqueness', () => {
  const available = [1, 3, 7];
  assert.deepEqual(selectPieces(available, 2), [1, 3]);
  assert.deepEqual(selectPieces(available, 2, [7, 1]), [7, 1]);
  assert.equal(selectPieces(available, 2, [1, 1]), null);
  assert.equal(selectPieces(available, 2, [3, 2]), null);
  assert.equal(selectPieces(available, 4), null);
});
