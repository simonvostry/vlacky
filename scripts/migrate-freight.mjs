import { createClient } from '@libsql/client';
import { migrationTarget } from './migration-target.mjs';
const url = migrationTarget('FREIGHT_MIGRATION_URL');
const client = createClient({
  url,
  authToken: url.startsWith('file:') ? undefined : process.env.TURSO_AUTH_TOKEN,
});
const tx = await client.transaction('write');
try {
  for (const [table, column] of [
    ['vehicles', 'wagon_kind'],
    ['vehicle_catalog', 'wagon_kind'],
    ['trains', 'kind'],
  ]) {
    const columns = (await tx.execute(`PRAGMA table_info(${table})`)).rows.map((r) => r.name);
    if (!columns.includes(column))
      await tx.execute(
        `ALTER TABLE ${table} ADD COLUMN ${column} TEXT NOT NULL DEFAULT 'passenger' CHECK (${column} IN ('passenger', 'freight'))`,
      );
  }
  await tx.commit();
  console.log('Freight migration complete. Existing records retained as passenger.');
} catch (error) {
  await tx.rollback();
  throw error;
} finally {
  tx.close();
  client.close();
}
