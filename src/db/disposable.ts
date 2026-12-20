// Historical destructive tools never load the application connection or .env.local.
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { dirname, join } from 'node:path';
import { requireTestFile } from '../../scripts/test-database';
import * as schema from './schema';

const file = requireTestFile();
const preview = !process.argv.includes('--apply');
const sqlite = new Database(file, { fileMustExist: true, readonly: preview });
if (preview) {
  const tables = process.argv[1].endsWith('seed.ts')
    ? ['train_vehicles', 'trains', 'vehicles']
    : process.argv[1].endsWith('scrape-vagonweb.ts')
      ? ['catalog_images', 'vehicle_catalog']
      : process.argv[1].endsWith('scrape-images.ts')
        ? ['catalog_images']
        : [];
  console.log('Preview only. Target:', file);
  for (const table of tables)
    console.log(
      'Rows subject to replacement:',
      table,
      sqlite
        .prepare('SELECT count(*) FROM ' + table)
        .pluck()
        .get(),
    );
  console.log('No changes. Pass --apply to run on this disposable copy.');
  sqlite.close();
  process.exit(0);
}
export const db = drizzle(sqlite, { schema });
export const imageDirectory = join(dirname(file), 'catalog');
