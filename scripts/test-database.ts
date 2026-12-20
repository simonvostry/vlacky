import { mkdtempSync, realpathSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { pushSQLiteSchema } from 'drizzle-kit/api';
import * as schema from '../src/db/schema';

export async function createTestDatabase() {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'vlacky-test-'));
  const file = join(directory, 'test.db');
  const client = createClient({ url: 'file:' + file });
  try {
    const plan = await pushSQLiteSchema(schema, drizzle(client));
    await plan.apply();
    return file;
  } finally {
    client.close();
  }
}

export function requireTestFile(path = process.env.VLACKY_TEST_DB) {
  if (!path) throw new Error('Set VLACKY_TEST_DB to the temporary file printed by npm run db:push.');
  const file = realpathSync(path);
  const dir = dirname(file);
  if (
    file !== resolve(path) ||
    dirname(dir) !== realpathSync(tmpdir()) ||
    !/^vlacky-test-[a-zA-Z0-9]+$/.test(basename(dir)) ||
    basename(file) !== 'test.db' ||
    statSync(file).nlink !== 1
  )
    throw new Error('Only a disposable Vlacky test database is allowed.');
  return file;
}
