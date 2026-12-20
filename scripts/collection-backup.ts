import { createClient, type Client } from '@libsql/client';
import Database from 'better-sqlite3';
import { closeSync, mkdirSync, openSync, renameSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';

const schemaQuery =
  "SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL AND (name NOT LIKE 'sqlite_%' OR name='sqlite_sequence') ORDER BY type,name";
const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';
const required = [
  'vehicles',
  'trains',
  'train_vehicles',
  'vehicle_catalog',
  'catalog_images',
  'vehicle_decoders',
  'decoder_functions',
  'vehicle_speed_profiles',
  'wagon_variants',
  'decoder_manufacturers',
  'decoder_models',
];

export function checkBackup(file: string) {
  const dir = mkdtempSync(join(tmpdir(), 'vlacky-restore-'));
  try {
    const restored = join(dir, 'restore.db');
    copyFileSync(file, restored);
    const db = new Database(restored, { readonly: true, fileMustExist: true });
    try {
      if (
        db.pragma('integrity_check', { simple: true }) !== 'ok' ||
        db.prepare('PRAGMA foreign_key_check').all().length
      )
        throw new Error('Backup integrity or foreign key check failed');
      for (const table of required) db.prepare('SELECT count(*) FROM ' + quote(table)).get();
      for (const [table, column] of [
        ['vehicle_speed_profiles', 'profile'],
        ['vehicle_decoders', 'cvs'],
        ['vehicles', 'epochs'],
      ]) {
        if (
          db
            .prepare('SELECT 1 FROM ' + quote(table) + ' WHERE NOT json_valid(' + quote(column) + ') LIMIT 1')
            .get()
        )
          throw new Error('Invalid JSON in ' + table);
      }
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function snapshot(client: Client, dir: string) {
  const schema = (await client.execute(schemaQuery)).rows;
  const tables = schema.filter((r) => r.type === 'table').map((r) => String(r.name));
  if (!required.every((t) => tables.includes(t))) throw new Error('Incomplete collection schema');
  // Single read transaction, including the schema check and AUTOINCREMENT counters.
  const [current, ...data] = await client.batch(
    [schemaQuery, ...tables.map((t) => 'SELECT * FROM ' + quote(t))],
    'read',
  );
  if (JSON.stringify(current.rows) !== JSON.stringify(schema))
    throw new Error('Schema changed during backup');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(
    dir,
    'vlacky-' + new Date().toISOString().replaceAll(':', '-') + '-' + randomUUID() + '.db',
  );
  const temp = file + '.partial';
  closeSync(openSync(temp, 'wx', 0o600));
  const db = new Database(temp);
  try {
    db.pragma('foreign_keys=OFF');
    db.transaction(() => {
      for (const r of schema) if (r.type === 'table' && r.name !== 'sqlite_sequence') db.exec(String(r.sql));
      for (const [i, t] of tables.entries()) {
        if (t === 'sqlite_sequence') db.exec('DELETE FROM sqlite_sequence');
        const { columns, rows } = data[i];
        if (!rows.length) continue;
        const insert = db.prepare(
          'INSERT INTO ' +
            quote(t) +
            ' (' +
            columns.map(quote).join(',') +
            ') VALUES (' +
            columns.map(() => '?').join(',') +
            ')',
        );
        for (const row of rows)
          insert.run(columns.map((k) => (row[k] instanceof ArrayBuffer ? Buffer.from(row[k]) : row[k])));
        if (
          db
            .prepare('SELECT count(*) FROM ' + quote(t))
            .pluck()
            .get() !== rows.length
        )
          throw new Error('Backup count mismatch');
      }
      for (const r of schema) if (r.type !== 'table') db.exec(String(r.sql));
    })();
  } finally {
    db.close();
  }
  checkBackup(temp);
  renameSync(temp, file);
  return file;
}

export async function backupProduction() {
  const url = process.env.TURSO_DATABASE_URL,
    authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url?.startsWith('libsql://') || !authToken) throw new Error('Explicit Turso configuration required');
  const client = createClient({ url, authToken, intMode: 'bigint' });
  try {
    return await snapshot(client, 'data/backups');
  } finally {
    client.close();
  }
}
