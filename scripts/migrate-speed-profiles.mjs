import { createClient } from '@libsql/client';
import { readFileSync } from 'node:fs';
import { migrationTarget } from './migration-target.mjs';
const url = migrationTarget('SPEED_PROFILE_MIGRATION_URL');
const client = createClient({
  url,
  authToken: url.startsWith('file:') ? undefined : process.env.TURSO_AUTH_TOKEN,
});
try {
  await client.batch(
    [readFileSync(new URL('./speed-profile-migration.sql', import.meta.url), 'utf8')],
    'write',
  );
  console.log('Current speed profile table ready. Existing collection data unchanged.');
} finally {
  client.close();
}
