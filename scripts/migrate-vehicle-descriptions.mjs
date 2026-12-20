import { createClient } from '@libsql/client';
import { migrationTarget } from './migration-target.mjs';
const url = migrationTarget('VEHICLE_DESCRIPTION_MIGRATION_URL');
const client = createClient({
  url,
  authToken: url.startsWith('file:') ? undefined : process.env.TURSO_AUTH_TOKEN,
});
const tx = await client.transaction('write');
try {
  const columns = new Set((await tx.execute('PRAGMA table_info(vehicles)')).rows.map((r) => r.name));
  for (const name of ['description', 'reference_notes'])
    if (!columns.has(name)) await tx.execute(`ALTER TABLE vehicles ADD COLUMN ${name} TEXT`);
  await tx.commit();
  console.log('Vehicle description and reference notes ready; existing content unchanged.');
} catch (error) {
  await tx.rollback();
  throw error;
} finally {
  tx.close();
  client.close();
}
