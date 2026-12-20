import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Existing migrations run directly under Node, including in the HTTP suites.
export function migrationTarget(key) {
  const url = process.env[key];
  if (!url) throw new Error('Set ' + key + ' explicitly. No implicit migration target.');
  if (url.startsWith('file:')) return url;
  if (!url.startsWith('libsql://') || !process.env.TURSO_AUTH_TOKEN) {
    throw new Error('Remote migrations require a libsql URL and an explicit token.');
  }
  execFileSync(
    process.execPath,
    ['--import', 'tsx', fileURLToPath(new URL('./backup.ts', import.meta.url))],
    {
      stdio: 'inherit',
      env: { ...process.env, TURSO_DATABASE_URL: url },
    },
  );
  return url;
}
