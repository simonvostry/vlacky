import { readdirSync } from 'node:fs';
import { checkBackup } from './collection-backup';
const file =
  process.argv[2] ??
  readdirSync('data/backups')
    .filter((name) => /^vlacky-.*\.db$/.test(name))
    .sort()
    .map((name) => 'data/backups/' + name)
    .at(-1);
if (!file) throw new Error('No SQLite backup found');
checkBackup(file);
console.log('Restore check passed:', file);
