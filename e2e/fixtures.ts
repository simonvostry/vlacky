import { test as base, expect } from '@playwright/test';
import { startTestServer } from '../tests/test-server';
import { rmSync } from 'node:fs';
import { dirname } from 'node:path';

import Database from 'better-sqlite3';
import { createTestDatabase } from '../scripts/test-database';
export { expect };

export const test = base.extend<
  Record<never, never>,
  { server: Awaited<ReturnType<typeof startTestServer>> }
>({
  server: [
    async ({}, provide) => {
      const file = await createTestDatabase();
      try {
        const db = new Database(file);
        try {
          db.exec(`
 INSERT INTO vehicle_catalog (id,designation,full_designation,operator,wagon_family,type,scraped_at) VALUES (1,'Bmz','Bmz Test','ČD','Test','wagon','test');
 INSERT INTO wagon_variants(id) VALUES(1);
 INSERT INTO vehicles(id,designation,type,wagon_variant_id,catalog_id,created_at) VALUES
 (1,'362','loco',NULL,NULL,'test'),(2,'Bmz','wagon',1,1,'test'),(3,'Bmz','wagon',1,1,'test'),(4,'Uacs','wagon',NULL,NULL,'test');
 UPDATE vehicles SET image_path='/img/cd-bmee.gif', image_width=264, image_height=41 WHERE id IN (2,3);
 UPDATE vehicles SET length_over_buffers_mm=CASE WHEN id=1 THEN 105 ELSE 165.5 END WHERE id IN (1,2,3);
 UPDATE vehicles SET wagon_kind='freight' WHERE id=4;
 INSERT INTO trains(id,number,name,created_at) VALUES (1,'70','Browser','test'),(2,'71','Order','test');
 INSERT INTO train_vehicles(train_id,vehicle_id,position) VALUES (1,1,1),(1,2,2);
 `);
        } finally {
          db.close();
        }

        const server = await startTestServer(file);
        try {
          await provide(server);
        } finally {
          await server.stop();
        }
      } finally {
        rmSync(dirname(file), { recursive: true, force: true });
      }
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ server }, provide) => {
    await provide(server.origin);
  },
});
test.beforeEach(async ({ context, server }) => {
  await context.addCookies([server.session]);
});
