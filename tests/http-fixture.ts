import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { startTestServer } from './test-server';

const migrationKeys = {
  freight: 'FREIGHT',
  decoders: 'DECODER',
  integration: 'INTEGRATION',
  'speed-profiles': 'SPEED_PROFILE',
  'wagon-variants': 'WAGON_VARIANTS',
  'vehicle-equipment': 'VEHICLE_EQUIPMENT',
  'lighting-defaults': 'LIGHTING',
  'vehicle-length': 'VEHICLE_LENGTH',
  epochs: 'EPOCH',
  'vehicle-descriptions': 'VEHICLE_DESCRIPTION',
  'decoder-catalog': 'DECODER_CATALOG',
};
export const equipmentMigrations = [
  'vehicle-equipment',
  'lighting-defaults',
  'vehicle-length',
  'epochs',
  'vehicle-descriptions',
  'decoder-catalog',
] as const;

export function httpFixture(t: TestContext) {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'vlacky-test-'));
  const file = join(directory, 'test.db');
  const url = 'file:' + file;
  const sqlite = new Database(file);
  let server: Awaited<ReturnType<typeof startTestServer>> | undefined;
  t.after(async () => {
    try {
      await server?.stop();
    } finally {
      sqlite.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
  function migrate(...names: (keyof typeof migrationKeys)[]) {
    for (const name of names)
      execFileSync(process.execPath, ['scripts/migrate-' + name + '.mjs'], {
        env: {
          ...process.env,
          TURSO_DATABASE_URL: url,
          TURSO_AUTH_TOKEN: 'test-only',
          [migrationKeys[name] + '_MIGRATION_URL']: url,
        },
      });
  }
  async function start() {
    if (server) throw new Error('Test server already running');
    server = await startTestServer(file);
    return server;
  }
  return { sqlite, url, migrate, start };
}
