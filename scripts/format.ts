import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
// Adopt formatting incrementally. CI compares the PR against its exact base.
const base = process.env.FORMAT_BASE || 'HEAD';
if (base !== 'HEAD' && !/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected base commit SHA');
function files(args: string[]) {
  return execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
}
const paths = new Set([
  ...files(['diff', '--name-only', '--diff-filter=ACMR', '-z', base, '--']),
  ...files([
    'ls-files',
    '--others',
    '--exclude-standard',
    '-z',
    '--',
    'src',
    'tests',
    'e2e',
    '.github',
    'playwright.config.ts',
    'scripts/*.ts',
  ]),
  ...files([
    'ls-files',
    '-z',
    '--',
    '.github',
    'e2e',
    'playwright.config.ts',
    'scripts/format.ts',
    'scripts/backup.ts',
    'scripts/check-backup.ts',
    'scripts/collection-backup.ts',
    'scripts/test-database.ts',
    'scripts/create-test-db.ts',
    'tests/maintenance.test.ts',
    'src/db/disposable.ts',
  ]),
]);
const selected = [...paths].filter((path) => /\.(tsx?|mjs|yml|yaml)$/.test(path) && existsSync(path));
if (selected.length)
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/prettier/bin/prettier.cjs'),
      process.argv.includes('--write') ? '--write' : '--check',
      '--',
      ...selected,
    ],
    { stdio: 'inherit' },
  );
