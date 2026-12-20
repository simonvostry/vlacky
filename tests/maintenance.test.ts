import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { rmSync, symlinkSync } from 'node:fs';
import { createClient } from '@libsql/client';
import Database from 'better-sqlite3';
import { createTestDatabase, requireTestFile } from '../scripts/test-database';
import { snapshot, checkBackup } from '../scripts/collection-backup';

test('seed cannot inherit a collection URL, follows no symlinks and previews before replacement', async (t) => {
  const file = await createTestDatabase();
  t.after(() => rmSync(dirname(file), { recursive: true, force: true }));
  const run = (target: string, apply: boolean) =>
    spawnSync(process.execPath, ['--import', 'tsx', 'src/db/seed.ts', ...(apply ? ['--apply'] : [])], {
      encoding: 'utf8',
      env: {
        ...process.env,
        TURSO_DATABASE_URL: 'file:' + file,
        TURSO_AUTH_TOKEN: 'test',
        VLACKY_TEST_DB: target,
      },
    });
  assert.notEqual(run('', true).status, 0);
  const link = join(dirname(file), 'alias.db');
  symlinkSync(file, link);
  assert.throws(() => requireTestFile(link));
  assert.equal(run(file, false).status, 0);
  const db = new Database(file);
  try {
    const count = () => db.prepare('SELECT count(*) FROM vehicles').pluck().get();
    assert.equal(count(), 0);
    assert.equal(run(file, true).status, 0);
    assert.ok(Number(count()) > 0);
  } finally {
    db.close();
  }
});

test('restore drill preserves rows, IDs, numeric precision, indexes and rejects damaged relationships', async (t) => {
  const file = await createTestDatabase();
  const client = createClient({ url: 'file:' + file, intMode: 'bigint' });
  t.after(() => {
    client.close();
    rmSync(dirname(file), { recursive: true, force: true });
  });
  await client.batch(
    [
      "INSERT INTO vehicles(id,designation,type,created_at,length_over_buffers_mm) VALUES(42,'Test','loco','test',100.1234567)",
      "INSERT INTO vehicle_speed_profiles VALUES (42,'{}','sample')",
      'CREATE INDEX demo_idx ON vehicles(designation)',
    ],
    'write',
  );
  const copy = await snapshot(client, dirname(file));
  const db = new Database(copy);
  try {
    assert.equal(
      db.prepare('SELECT length_over_buffers_mm FROM vehicles WHERE id=42').pluck().get(),
      100.1234567,
    );
    assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE name='demo_idx'").get());
    db.pragma('foreign_keys=OFF');
    db.exec('DELETE FROM vehicles');
  } finally {
    db.close();
  }
  assert.throws(() => checkBackup(copy), /foreign key/);
});
