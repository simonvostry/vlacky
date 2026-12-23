import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { imageVersions } from '../scripts/gallery-images';

test('only changed image bytes invalidate their own version', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'vlacky-images-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'gallery'));
  const preview = path.join(root, 'gallery', 'train.webp');
  const original = path.join(root, 'train.gif');
  await writeFile(preview, 'first');
  await writeFile(original, 'original');
  const before = await imageVersions(root);
  await writeFile(original, 'original');
  await writeFile(preview, 'second');
  const after = await imageVersions(root);
  assert.match(before['/img/train.gif'], /^[a-f0-9]{16}$/);
  assert.equal(after['/img/train.gif'], before['/img/train.gif']);
  assert.notEqual(after['/img/gallery/train.webp'], before['/img/gallery/train.webp']);
});
