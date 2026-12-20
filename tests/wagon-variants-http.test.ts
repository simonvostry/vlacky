import { httpFixture, equipmentMigrations } from './http-fixture';
import { createClient } from '@libsql/client';
import { wagonConfigurationSnapshot } from '../src/lib/wagon-configuration-snapshot';
import { parse } from 'node-html-parser';
import assert from 'node:assert/strict';
import test from 'node:test';

test(
  'wagon variants preserve identities, equipment and safe quantity allocation',
  { timeout: 90_000 },
  async (t) => {
    const { sqlite, migrate, start, url } = httpFixture(t);
    sqlite.exec(`CREATE TABLE vehicles (id INTEGER PRIMARY KEY, designation TEXT NOT NULL, operator TEXT, type TEXT NOT NULL, class_type TEXT, image_path TEXT, image_width INTEGER, image_height INTEGER, manufacturer TEXT, catalog_number TEXT, catalog_id INTEGER, catalog_image_id INTEGER, dcc_address INTEGER, is_template INTEGER NOT NULL DEFAULT 0, notes TEXT, created_at TEXT NOT NULL DEFAULT '2026-09-05');
    CREATE TABLE trains (id INTEGER PRIMARY KEY, number TEXT, name TEXT, category TEXT, route TEXT, era TEXT, notes TEXT, created_at TEXT);
    CREATE TABLE train_vehicles (id INTEGER PRIMARY KEY, train_id INTEGER REFERENCES trains(id), vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE CASCADE, position INTEGER, dcc_address_override INTEGER, lighting_decoder_address INTEGER, notes TEXT);
    CREATE TABLE decoder_functions (id INTEGER PRIMARY KEY, vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE CASCADE, function_number INTEGER NOT NULL, label TEXT NOT NULL, description TEXT);
    INSERT INTO vehicles (id, designation, type, dcc_address) VALUES (1, 'Test locomotive', 'loco', 3), (2, 'Test wagon', 'wagon', NULL);
    INSERT INTO decoder_functions (vehicle_id, function_number, label) VALUES (1, 0, 'Legacy lights');
    INSERT INTO trains (id, number) VALUES (1, '123');
    INSERT INTO train_vehicles (id, train_id, vehicle_id, position) VALUES (1, 1, 2, 1);
    CREATE TABLE vehicle_catalog (id INTEGER PRIMARY KEY, designation TEXT NOT NULL, code TEXT, full_designation TEXT NOT NULL, operator TEXT NOT NULL, wagon_family TEXT NOT NULL, type TEXT NOT NULL, class_type TEXT, uic_number TEXT, inventory_range TEXT, year_built TEXT, manufacturer TEXT, year_reconstructed TEXT, reconstructor TEXT, units_built TEXT, units_in_service TEXT, year_retired TEXT, max_speed TEXT, vehicle_code TEXT, image_path TEXT, image_width INTEGER, image_height INTEGER, source_url TEXT, scraped_at TEXT NOT NULL);
    CREATE TABLE catalog_images (id INTEGER PRIMARY KEY, catalog_id INTEGER REFERENCES vehicle_catalog(id), image_path TEXT NOT NULL, image_width INTEGER, image_height INTEGER, source_url TEXT, label TEXT, sort_order INTEGER NOT NULL);
    INSERT INTO vehicle_catalog (id, designation, full_designation, operator, wagon_family, type, scraped_at) VALUES (1, 'Catalog passenger', 'Catalog passenger', 'Test', 'test', 'wagon', '2026-09-26');
    INSERT INTO catalog_images VALUES (1, 1, '/img/test.gif', 100, 20, NULL, NULL, 0);
    UPDATE vehicles SET catalog_id=1, catalog_image_id=1 WHERE id=2;`);
    const before = Object.fromEntries(
      ['vehicles', 'trains', 'vehicle_catalog', 'train_vehicles', 'decoder_functions'].map((t) => [
        t,
        sqlite.prepare(`SELECT * FROM ${t}`).all(),
      ]),
    );
    migrate('freight', 'freight');
    for (const [table, rows] of Object.entries(before)) {
      const after = sqlite
        .prepare(`SELECT * FROM ${table}`)
        .all()
        .map((r) => {
          const row = r as Record<string, unknown>;
          delete row.wagon_kind;
          delete row.kind;
          return row;
        });
      assert.deepEqual(after, rows);
    }
    assert.equal(
      (sqlite.prepare('SELECT wagon_kind FROM vehicles WHERE id=2').get() as { wagon_kind: string })
        .wagon_kind,
      'passenger',
    );
    migrate('decoders', 'speed-profiles');
    sqlite.exec(`INSERT INTO vehicle_catalog (id, designation, full_designation, operator, wagon_family, type, wagon_kind, scraped_at) VALUES (2, 'Catalog freight', 'Catalog freight', 'Test', 'freight', 'wagon', 'freight', '2026-09-26');
    INSERT INTO catalog_images VALUES (2, 2, '/img/test.gif', 100, 20, NULL, NULL, 0);`);
    for (let id = 10; id < 19; id++)
      sqlite
        .prepare(
          "INSERT INTO vehicles (id,designation,type,wagon_kind,image_path,image_width,image_height,notes) VALUES (?,'Uacs','wagon','freight','/img/owned/test-uacs.png',145,42,?)",
        )
        .run(id, `Original piece ${id}`);
    sqlite.exec(
      "INSERT INTO vehicles (id,designation,type,wagon_kind,image_path) VALUES (20,'Uacs','wagon','freight','/img/red.png'),(21,'Uacs','wagon','freight','/img/green.png'); UPDATE vehicles SET dcc_address=44 WHERE id=11;",
    );
    sqlite.exec('INSERT INTO train_vehicles (train_id,vehicle_id,position) VALUES (1,10,2)');
    const originalPieces = sqlite.prepare('SELECT * FROM vehicles ORDER BY id').all();
    migrate('wagon-variants');
    const grouped = sqlite.prepare('SELECT * FROM vehicles ORDER BY id').all();
    migrate('wagon-variants');
    assert.deepEqual(sqlite.prepare('SELECT * FROM vehicles ORDER BY id').all(), grouped);
    assert.deepEqual(
      grouped.map((r) => {
        const copy = { ...(r as Record<string, unknown>) };
        for (const key of ['wagon_variant_id', 'magnetic_couplers', 'has_lights', 'running_number'])
          delete copy[key];
        return copy;
      }),
      originalPieces,
    );
    assert.equal(
      (
        sqlite
          .prepare('SELECT count(DISTINCT wagon_variant_id) AS n FROM vehicles WHERE id BETWEEN 10 AND 18')
          .get() as { n: number }
      ).n,
      1,
    );
    assert.equal(
      (
        sqlite
          .prepare('SELECT count(DISTINCT wagon_variant_id) AS n FROM vehicles WHERE id IN (10,20,21)')
          .get() as { n: number }
      ).n,
      3,
    );
    migrate(...equipmentMigrations);
    const { request, save, bearer, logs } = await start();
    const get = async (id: number) => (await request(`/api/vozidla/${id}`)).json();
    const a = await get(10);
    const variantId = a.wagonVariantId;
    assert.equal(a.magneticCouplers, null);
    assert.equal(a.hasLights, false);
    const gallery = parse(await (await request('/nakladni-vozy')).text());
    const tiles = gallery
      .querySelectorAll('a[href^="/nakladni-vozy/"]')
      .filter((a) => /^\/nakladni-vozy\/\d+$/.test(a.getAttribute('href')!));
    assert.equal(tiles.length, 3);
    assert.ok(tiles.some((a) => a.text.includes('9 ks')));
    const edit = await save(
      '/api/vozidla/11',
      { magneticCouplers: true, hasLights: false, runningNumber: 'My 11' },
      'PUT',
    );
    assert.equal(edit.status, 200);
    assert.equal((await get(11)).wagonVariantId, variantId);
    assert.equal((await get(11)).dccAddress, 44);
    assert.equal((await get(10)).magneticCouplers, null);
    assert.equal((await save('/api/vozidla/11', { hasLights: 'yes' }, 'PUT')).status, 400);
    const flags = [
      'magneticCouplerA',
      'magneticCouplerB',
      'hasTailLights',
      'hasSoundDecoder',
      'hasSpeaker',
      'isWeathered',
    ];
    for (const key of flags) assert.equal(a[key], false);
    assert.equal((await get(11)).magneticCouplerA, true);
    assert.equal((await get(11)).magneticCouplerB, true); // legacy API compatibility
    assert.equal(
      (
        await save(
          '/api/vozidla/11',
          {
            editScope: 'variant',
            magneticCouplerB: false,
            hasTailLights: true,
            hasSoundDecoder: false,
            hasSpeaker: true,
            isWeathered: true,
          },
          'PUT',
        )
      ).status,
      200,
    );
    const equipped = await get(11);
    assert.equal(equipped.magneticCouplerA, true);
    assert.equal(equipped.magneticCouplerB, false);
    assert.equal(equipped.magneticCouplers, null);
    assert.equal(equipped.hasSpeaker, true);
    assert.equal(equipped.hasSoundDecoder, false);
    assert.equal(equipped.wagonVariantId, variantId);
    for (const key of flags) assert.equal((await get(10))[key], false); // whole-variant scope must never copy physical equipment
    for (const key of flags)
      for (const invalid of [null, 'yes', 1])
        assert.equal((await save('/api/vozidla/11', { [key]: invalid }, 'PUT')).status, 400);
    await save('/api/vozidla/11', { notes: 'Only notes changed' }, 'PUT');
    assert.equal((await get(11)).hasSpeaker, true);
    assert.equal((await save('/api/vozidla/1', { isWeathered: true }, 'PUT')).status, 200);
    assert.equal((await get(1)).isWeathered, true);
    assert.equal((await get(1)).dccAddress, 3);
    assert.deepEqual(a.epochs, []);
    for (const invalid of [[0], [7], [1.5], ['5'], [5, 5], null, 'V', 5])
      assert.equal((await save('/api/vozidla/10', { epochs: invalid }, 'PUT')).status, 400);
    assert.equal(
      (await save('/api/vozidla/10', { epochs: [6, 5], epochNotes: 'Manufacturer: V-VI' }, 'PUT')).status,
      200,
    );
    assert.deepEqual((await get(11)).epochs, [5, 6]);
    assert.equal((await get(11)).epochNotes, 'Manufacturer: V-VI');
    await save('/api/vozidla/11', { notes: 'Epoch preserved' }, 'PUT');
    assert.deepEqual((await get(11)).epochs, [5, 6]);
    await save('/api/vozidla/1', { epochs: [4], epochNotes: 'Old source' }, 'PUT');
    await save('/api/vozidla/1', { epochs: [5] }, 'PUT');
    assert.equal((await get(1)).epochNotes, null);
    await save('/api/vozidla/1', { epochs: [] }, 'PUT');
    assert.deepEqual((await get(1)).epochs, []);
    // Length is a shared model specification; normal edits never split copies.
    assert.equal(a.lengthOverBuffersMm, null);
    for (const invalid of [0, -1, 10001, '165', true])
      assert.equal((await save('/api/vozidla/10', { lengthOverBuffersMm: invalid }, 'PUT')).status, 400);
    assert.equal((await save('/api/vozidla/10', { lengthOverBuffersMm: 165.25 }, 'PUT')).status, 200);
    assert.equal((await get(11)).lengthOverBuffersMm, 165.25);
    await save('/api/vozidla/11', { notes: 'Length preserved' }, 'PUT');
    assert.equal((await get(11)).lengthOverBuffersMm, 165.25);
    assert.equal((await save('/api/vozidla/1', { lengthOverBuffersMm: 101.5 }, 'PUT')).status, 200);
    assert.equal((await get(1)).lengthOverBuffersMm, 101.5);
    assert.equal((await get(1)).dccAddress, 3);
    assert.equal((await save('/api/vozidla/1', { lengthOverBuffersMm: null }, 'PUT')).status, 200);
    assert.equal((await get(1)).lengthOverBuffersMm, null);
    const resize = (body: unknown) => save(`/api/varianty-vozu/${variantId}`, body, 'PUT');
    assert.equal((await resize({ quantity: 10, expectedQuantity: 9 })).status, 200);
    const extra = sqlite
      .prepare('SELECT * FROM vehicles WHERE wagon_variant_id=? ORDER BY id DESC LIMIT 1')
      .get(variantId) as {
      id: number;
      dcc_address: number | null;
      magnetic_couplers: number | null;
      notes: string | null;
    };
    assert.equal((await get(extra.id)).lengthOverBuffersMm, 165.25);
    assert.deepEqual((await get(extra.id)).epochs, [5, 6]);
    assert.equal((await get(extra.id)).epochNotes, 'Manufacturer: V-VI');
    assert.equal(extra.dcc_address, null);
    assert.equal(extra.magnetic_couplers, null);
    assert.equal(extra.notes, null);
    for (const key of flags) assert.equal((await get(extra.id))[key], false);
    assert.equal((await resize({ quantity: 11, expectedQuantity: 9 })).status, 409);
    assert.equal((await resize({ quantity: 9, expectedQuantity: 10 })).status, 400);
    assert.equal((await resize({ quantity: 9, expectedQuantity: 10, removeVehicleIds: [10] })).status, 409);
    assert.equal((await request('/api/vozidla/10', { method: 'DELETE' })).status, 409);
    assert.equal(
      (await resize({ quantity: 9, expectedQuantity: 10, removeVehicleIds: [extra.id] })).status,
      200,
    );
    assert.equal(
      (await save('/api/vozidla/10', { imagePath: '/img/owned/uacs-improved.png' }, 'PUT')).status,
      200,
    );
    assert.equal((await get(11)).imagePath, '/img/owned/uacs-improved.png');
    assert.equal((await get(10)).wagonVariantId, variantId);
    assert.equal(
      (
        await save(
          '/api/vozidla/18',
          {
            imagePath: '/img/owned/uacs-yellow-stripe.png',
            lengthOverBuffersMm: 166.125,
            epochs: [4],
            editScope: 'new-variant',
          },
          'PUT',
        )
      ).status,
      200,
    );
    assert.notEqual((await get(18)).wagonVariantId, variantId);
    assert.equal((await get(10)).imagePath, '/img/owned/uacs-improved.png');
    assert.equal((await get(18)).notes, 'Original piece 18');
    assert.equal((await get(18)).lengthOverBuffersMm, 166.125);
    assert.deepEqual((await get(18)).epochs, [4]);
    assert.equal((await get(18)).epochNotes, null);
    assert.deepEqual((await get(10)).epochs, [5, 6]);
    assert.equal((await get(10)).lengthOverBuffersMm, 165.25);
    const train = await (await save('/api/vlaky', { name: 'Nine pieces', kind: 'freight' })).json();
    const trainPath = `/api/vlaky/${train.id}/vozidla`;
    assert.equal((await save(trainPath, { variantId, quantity: 2, vehicleIds: [11, 12] })).status, 201);
    assert.equal((await save(trainPath, { variantId, quantity: 2, vehicleIds: [13, 13] })).status, 409);
    assert.equal((await save(trainPath, { vehicleId: 11 })).status, 409);
    const parallel = await Promise.all([
      save(trainPath, { variantId, quantity: 6 }),
      save(trainPath, { variantId, quantity: 6 }),
    ]);
    assert.deepEqual(parallel.map((r) => r.status).sort(), [201, 409], logs());
    const trainIds = sqlite
      .prepare('SELECT vehicle_id FROM train_vehicles WHERE train_id=? ORDER BY position')
      .all(train.id) as { vehicle_id: number }[];
    assert.equal(trainIds.length, 8);
    assert.equal(new Set(trainIds.map((r) => r.vehicle_id)).size, 8);
    assert.equal((await save('/api/vlaky/1/vozidla', { vehicleId: 11 })).status, 201); // alternate compositions allowed
    const assignment = sqlite
      .prepare('SELECT id FROM train_vehicles WHERE train_id=? LIMIT 1')
      .get(train.id) as { id: number };
    assert.equal(
      (await save('/api/vlaky/1/vozidla', { trainVehicleId: assignment.id }, 'DELETE')).status,
      404,
    );
    assert.equal(
      (
        await save(
          '/api/vlaky/1/vozidla',
          { trainVehicleId: assignment.id, action: 'move', direction: 'up' },
          'PUT',
        )
      ).status,
      404,
    );
    const made = await save('/api/vozidla', {
      designation: 'Three new copies',
      type: 'wagon',
      wagonKind: 'passenger',
      imagePath: '/img/three.png',
      lengthOverBuffersMm: 123.75,
      quantity: 3,
      dccAddress: 99,
      hasLights: true,
      magneticCouplers: true,
      hasSoundDecoder: true,
      hasSpeaker: true,
      hasTailLights: true,
      isWeathered: true,
    });
    assert.equal(made.status, 201);
    const first = await made.json();
    const copies = sqlite
      .prepare('SELECT * FROM vehicles WHERE wagon_variant_id=? ORDER BY id')
      .all(first.wagonVariantId) as { dcc_address: number | null; magnetic_couplers: number | null }[];
    assert.equal(copies.length, 3);
    assert.equal(copies[0].dcc_address, 99);
    assert.equal(copies[1].dcc_address, null);
    assert.equal(copies[1].magnetic_couplers, null);
    for (const key of ['hasSoundDecoder', 'hasSpeaker', 'hasTailLights', 'isWeathered', 'hasLights'])
      assert.equal(first[key], true);
    const newIds = sqlite
      .prepare('SELECT id FROM vehicles WHERE wagon_variant_id=? ORDER BY id')
      .all(first.wagonVariantId) as { id: number }[];
    for (const key of flags) assert.equal((await get(newIds[1].id))[key], false);
    const another = await (
      await save('/api/vozidla', {
        designation: 'Three new copies',
        type: 'wagon',
        wagonKind: 'passenger',
        imagePath: '/img/three.png',
        lengthOverBuffersMm: 123.75,
      })
    ).json();
    assert.equal(another.wagonVariantId, first.wagonVariantId);
    assert.equal((await get(newIds[1].id)).lengthOverBuffersMm, 123.75);
    assert.equal(another.hasLights, false);
    assert.equal((await get(newIds[1].id)).hasLights, false);
    await save(`/api/vozidla/${first.id}`, { notes: 'Lighting unchanged' }, 'PUT');
    assert.equal((await get(first.id)).hasLights, true);
    await save(`/api/vozidla/${first.id}`, { hasLights: null }, 'PUT');
    assert.equal((await get(first.id)).hasLights, false);
    const snapshot = await (
      await request('/api/integrations/v1/snapshot', { headers: { authorization: `Bearer ${bearer}` } })
    ).json();
    const exported = snapshot.vehicles.find((v: { id: number }) => v.id === 11);
    assert.equal(exported.sourceId, 'vlacky:vehicle:11');
    assert.equal(exported.referenceOnly.magneticCouplers, null);
    assert.equal(exported.referenceOnly.hasLights, false);
    assert.equal(exported.referenceOnly.wagonVariantId, variantId);
    for (const key of flags) assert.equal(exported.referenceOnly[key], (await get(11))[key]);
    assert.equal(exported.referenceOnly.hasLights, false); // general lighting is independent of red tail lights
    assert.equal(exported.referenceOnly.hasTailLights, true);
    assert.equal(snapshot.schemaVersion, '1.7');
    assert.deepEqual(exported.referenceOnly.epochs, [5, 6]);
    assert.equal(exported.referenceOnly.epochNotes, 'Manufacturer: V-VI');
    const filtered = parse(await (await request('/nakladni-vozy?epocha=5')).text());
    assert.ok(filtered.querySelector('a[href="/nakladni-vozy/10"]'));
    assert.equal(filtered.querySelector('a[href="/nakladni-vozy/18"]'), null);
    // A catalog type can contain differently dated liveries. A filtered card
    // must show matching artwork with either color-display preference.
    sqlite.exec(`UPDATE vehicle_catalog SET epochs='[4]', image_path='/img/base-iv.png' WHERE id=2;
      UPDATE catalog_images SET epochs='[5]', epoch_notes='Exact livery V', image_path='/img/livery-v.png' WHERE id=2;
      INSERT INTO catalog_images (id,catalog_id,image_path,sort_order,epochs,epoch_notes) VALUES (3,2,'/img/livery-vi.png',1,'[6]','Exact livery VI');`);
    for (const barvy of ['0', '1']) {
      const catalog = parse(await (await request(`/katalog?typ=freight&epocha=5&barvy=${barvy}`)).text());
      const card = catalog.querySelector('a[href="/katalog/2"]');
      assert.ok(card?.querySelector('img[src="/img/livery-v.png"]'));
      assert.equal(card?.querySelector('img[src="/img/livery-vi.png"]'), null);
      assert.equal(card?.querySelector('img[src="/img/base-iv.png"]'), null);
    }
    const epochChecks = (html: string) =>
      parse(html)
        .querySelectorAll('input[type="checkbox"][checked]')
        .map((n) => n.getAttribute('aria-label'))
        .filter((n) => n?.startsWith('Epocha '));
    assert.deepEqual(
      epochChecks(await (await request('/nakladni-vozy/novy?catalogId=2&catalogImageId=2&epochs=6')).text()),
      ['Epocha V'],
    );
    assert.deepEqual(
      epochChecks(await (await request('/nakladni-vozy/novy?catalogId=2&catalogImageId=3')).text()),
      ['Epocha VI'],
    );
    assert.deepEqual(
      epochChecks(await (await request('/nakladni-vozy/novy?catalogId=1&catalogImageId=3')).text()),
      [],
    );
    assert.deepEqual(epochChecks(await (await request('/nakladni-vozy/novy?catalogId=2')).text()), [
      'Epocha IV',
    ]);
    assert.equal(exported.referenceOnly.lengthOverBuffersMm, 165.25);
    assert.equal((await request('/vozy/' + first.id + '/upravit')).status, 200);
    assert.ok(parse(await (await request('/nakladni-vozy/11')).text()).text.includes('165,25 mm'));
    assert.equal(
      (
        await request(`/api/varianty-vozu/${variantId}`, {
          method: 'PUT',
          headers: { authorization: `Bearer ${bearer}` },
          body: JSON.stringify({ quantity: 1, expectedQuantity: 8 }),
        })
      ).status,
      401,
    );
    assert.equal((await request(`/nakladni-vozy/11`)).status, 200);
    assert.ok(parse(await (await request(`/soupravy/${train.id}`)).text()).text.includes('0/8'));
    // Regression: correcting an operator on a four-piece passenger variant must
    // keep one gallery card, with physical configuration independent per copy.
    const four = await (
      await save('/api/vozidla', {
        designation: 'Bap regression',
        operator: 'ČSD/ČD',
        type: 'wagon',
        wagonKind: 'passenger',
        imagePath: '/img/four-bap.png',
        quantity: 4,
        dccAddress: 69,
        hasLights: true,
      })
    ).json();
    const fourIds = (
      sqlite
        .prepare('SELECT id FROM vehicles WHERE wagon_variant_id=? ORDER BY id')
        .all(four.wagonVariantId) as { id: number }[]
    ).map((r) => r.id);
    assert.equal(fourIds.length, 4);
    assert.equal(
      (await save(`/api/vozidla/${four.id}`, { operator: 'ČSD', editScope: 'piece' }, 'PUT')).status,
      200,
    ); // old form compatibility
    await save(
      `/api/vozidla/${fourIds[1]}`,
      {
        epochs: [4],
        classType: '2',
        manufacturer: 'Test Maker',
        catalogNumber: '123',
        hasTailLights: true,
        runningNumber: 'Second copy',
      },
      'PUT',
    );
    for (const id of fourIds) {
      const piece = await get(id);
      assert.equal(piece.wagonVariantId, four.wagonVariantId);
      assert.equal(piece.operator, 'ČSD');
      assert.deepEqual(piece.epochs, [4]);
      assert.equal(piece.classType, '2');
      assert.equal(piece.manufacturer, 'Test Maker');
      assert.equal(piece.catalogNumber, '123');
      assert.equal(piece.dccAddress, id === four.id ? 69 : null);
      assert.equal(piece.hasLights, id === four.id);
      assert.equal(piece.hasTailLights, id === fourIds[1]);
      assert.equal(piece.runningNumber, id === fourIds[1] ? 'Second copy' : null);
    }
    const passenger = parse(await (await request('/vozy?op=ČSD&epocha=4')).text());
    const bapCards = passenger
      .querySelectorAll('a[href^="/vozy/"]')
      .filter((n) => fourIds.some((id) => n.getAttribute('href') === `/vozy/${id}`));
    assert.equal(bapCards.length, 1);
    assert.ok(bapCards[0].text.includes('4 ks'));
    assert.equal((await save(`/api/vozidla/${four.id}`, { type: 'loco' }, 'PUT')).status, 400);
    assert.equal((await get(four.id)).type, 'wagon');
    assert.equal(
      (await save(`/api/vozidla/${four.id}`, { hasLights: false, editScope: 'new-variant' }, 'PUT')).status,
      400,
    );
    assert.equal((await get(four.id)).hasLights, true); // failed detachment is atomic
    // The two UI paths expose disjoint fields, and their API modes enforce it.
    for (const [section, id] of [
      ['vozy', four.id],
      ['nakladni-vozy', 10],
    ] as const) {
      const model = parse(await (await request(`/${section}/${id}/upravit`)).text());
      const piece = parse(await (await request(`/${section}/${id}/kus/upravit`)).text());
      assert.ok(model.querySelector('#vehicle-length'));
      assert.ok(model.querySelector('input[aria-label="Epocha IV"]'));
      assert.equal(model.querySelector('#piece-dcc-address'), null);
      assert.equal(model.querySelector('#hasLights'), null);
      assert.ok(!model.querySelectorAll('button').some((b) => b.text.includes('Smazat')));
      assert.ok(piece.querySelector('#piece-dcc-address'));
      assert.ok(piece.querySelector('#hasLights'));
      assert.equal(piece.querySelector('#vehicle-length'), null);
      assert.equal(piece.querySelector('input[aria-label="Epocha IV"]'), null);
      assert.equal(piece.querySelector('#model-manufacturer'), null);
      const details = parse(await (await request(`/${section}/${id}`)).text());
      assert.ok(details.querySelector(`a[href="/${section}/${id}/upravit"]`));
      assert.ok(details.querySelector(`button[aria-label^="Upravit vůz"]`));
      assert.equal(details.querySelector('#piece-count'), null);
      assert.ok(details.querySelector('button[aria-label="Přidat další vůz"]'));
      assert.equal(details.querySelector('aside'), null);
      const header = details.querySelector('section[aria-label="Společné údaje vozu"]');
      assert.ok(header);
      assert.ok(!header.text.includes('DCC'));
      const selected = details.querySelector(`[data-piece-id="${id}"]`);
      assert.ok(selected?.querySelector(`a[aria-current="page"][aria-controls="piece-details-${id}"]`));
      assert.equal(selected?.querySelector(`button[aria-label^="Upravit dekodér"]`), null);
      assert.ok(!selected?.text.includes('Zatím bez dekodéru'));
      for (const row of details.querySelectorAll('[data-piece-id]')) {
        const pieceId = row.getAttribute('data-piece-id');
        assert.equal(row.querySelectorAll(`button[aria-label^="Upravit vůz"]`).length, 1);
        if (pieceId !== String(id))
          assert.ok(row.querySelector(`#piece-details-${pieceId}`)?.hasAttribute('hidden'));
      }
      const before = await get(id);
      for (const fields of [
        { operator: 'Wrong' },
        { epochs: [1] },
        { imagePath: '/img/wrong.png' },
        { catalogId: 1 },
      ]) {
        assert.equal(
          (await save(`/api/vozidla/${id}`, { editMode: 'piece', dccAddress: 5, ...fields }, 'PUT')).status,
          400,
        );
      }
      for (const fields of [
        { dccAddress: 5 },
        { hasLights: true },
        { runningNumber: 'Wrong' },
        { notes: 'Wrong' },
        { isTemplate: true },
      ]) {
        assert.equal(
          (await save(`/api/vozidla/${id}`, { editMode: 'model', operator: 'Wrong', ...fields }, 'PUT'))
            .status,
          400,
        );
      }
      assert.deepEqual(await get(id), before); // rejected cross-editor writes are atomic
    }
    assert.equal(
      (await save(`/api/vozidla/${four.id}`, { editMode: 'piece', dccAddress: 70 }, 'PUT')).status,
      200,
    );
    assert.equal((await get(four.id)).dccAddress, 70);
    assert.equal((await get(fourIds[1])).dccAddress, null);
    assert.equal(
      (await save(`/api/vozidla/${four.id}`, { editMode: 'model', catalogId: 1, catalogImageId: 1 }, 'PUT'))
        .status,
      200,
    );
    for (const id of fourIds) {
      assert.equal((await get(id)).catalogId, 1);
      assert.equal((await get(id)).catalogImageId, 1);
    }
    for (const fields of [{ catalogId: 9999 }, { catalogId: 1, catalogImageId: 3 }, { catalogId: null }]) {
      assert.equal(
        (await save(`/api/vozidla/${four.id}`, { editMode: 'model', ...fields }, 'PUT')).status,
        400,
      );
    }
    assert.equal(
      (
        await save(
          `/api/vozidla/${four.id}`,
          { editMode: 'model', catalogId: null, catalogImageId: null },
          'PUT',
        )
      ).status,
      200,
    );
    for (const id of fourIds) {
      assert.equal((await get(id)).catalogId, null);
      assert.equal((await get(id)).catalogImageId, null);
      assert.equal((await get(id)).imagePath, '/img/four-bap.png');
    }
    for (const mode of [null, ['piece'], {}, 'all', 1])
      assert.equal(
        (await save(`/api/vozidla/${four.id}`, { editMode: mode, hasLights: false }, 'PUT')).status,
        400,
      );
    assert.equal((await save('/api/vozidla/1', { editMode: 'piece', dccAddress: 5 }, 'PUT')).status, 400);
    // Shared descriptions and independent physical provenance.
    assert.equal(
      (
        await save(
          `/api/vozidla/${four.id}`,
          { description: '80 míst, klimatizace.', editMode: 'model' },
          'PUT',
        )
      ).status,
      200,
    );
    for (const id of fourIds) assert.equal((await get(id)).description, '80 míst, klimatizace.');
    assert.equal(
      (await save(`/api/vozidla/${four.id}`, { description: 'Wrong', editMode: 'piece' }, 'PUT')).status,
      400,
    );
    await save(
      `/api/vozidla/${four.id}`,
      {
        hasLights: true,
        magneticCouplerB: true,
        isWeathered: true,
        runningNumber: 'unique',
        referenceNotes: 'Keep source',
        notes: 'personal',
      },
      'PUT',
    );
    const decoder = {
      id: 'copy-decoder',
      name: 'Osvětlení',
      manufacturer: 'Test',
      model: 'Model',
      address: 72,
      soundProject: 'Project',
      manualUrl: '',
      notes: 'Decoder note',
      cvs: [{ number: 1, value: 72, cv31: null, cv32: null, note: '' }],
      functions: [
        { functionNumber: 0, label: 'Světla', category: 'light', behavior: 'toggle', description: '' },
      ],
    };
    assert.equal(
      (await save(`/api/vozidla/${four.id}/dekodery`, { dccAddress: 70, decoders: [decoder] }, 'PUT')).status,
      200,
    );
    const sourceBefore = await get(four.id);
    const copiedResponse = await save(`/api/vozidla/${four.id}/kopie`, { mode: 'equipment' });
    assert.equal(copiedResponse.status, 201);
    const copied = await copiedResponse.json();
    assert.notEqual(copied.id, four.id);
    assert.equal(copied.wagonVariantId, sourceBefore.wagonVariantId);
    assert.equal(copied.description, sourceBefore.description);
    assert.equal(copied.imagePath, sourceBefore.imagePath);
    assert.equal(copied.dccAddress, 70);
    assert.equal(copied.runningNumber, null);
    assert.equal(copied.notes, null);
    assert.equal(copied.referenceNotes, null);
    assert.equal(copied.hasLights, true);
    assert.equal(copied.magneticCouplerB, true);
    assert.equal(copied.isWeathered, true);
    assert.equal(copied.decoders.length, 1);
    assert.notEqual(copied.decoders[0].id, decoder.id);
    assert.equal(copied.decoders[0].vehicleId, copied.id);
    for (const key of Object.keys(decoder).filter((key) => key !== 'id'))
      assert.deepEqual(copied.decoders[0][key], decoder[key as keyof typeof decoder]);
    assert.equal(
      (
        sqlite.prepare('SELECT count(*) AS n FROM train_vehicles WHERE vehicle_id=?').get(copied.id) as {
          n: number;
        }
      ).n,
      0,
    );
    await save(
      `/api/vozidla/${copied.id}/dekodery`,
      { dccAddress: 75, decoders: [{ ...copied.decoders[0], name: 'Independent' }] },
      'PUT',
    );
    assert.equal((await get(four.id)).dccAddress, 70);
    assert.equal(
      (await (await request(`/api/vozidla/${four.id}/dekodery`)).json()).decoders[0].name,
      'Osvětlení',
    );
    const blank = await (await save(`/api/vozidla/${four.id}/kopie`, { mode: 'blank' })).json();
    assert.equal(blank.hasLights, false);
    assert.equal(blank.magneticCouplerB, false);
    assert.equal(blank.isWeathered, false);
    assert.equal(blank.dccAddress, null);
    assert.deepEqual(blank.decoders, []);
    assert.equal((await save('/api/vozidla/1/kopie', { mode: 'equipment' })).status, 400);
    assert.equal((await save('/api/vozidla/999999/kopie', { mode: 'blank' })).status, 404);
    assert.equal((await save(`/api/vozidla/${four.id}/kopie`, { mode: 'unknown' })).status, 400);
    assert.equal((await request(`/api/vozidla/${copied.id}`, { method: 'DELETE' })).status, 200);
    assert.equal(
      (
        sqlite.prepare('SELECT count(*) AS n FROM vehicle_decoders WHERE vehicle_id=?').get(copied.id) as {
          n: number;
        }
      ).n,
      0,
    );
    assert.equal(
      (
        sqlite.prepare('SELECT count(*) AS n FROM decoder_functions WHERE vehicle_id=?').get(copied.id) as {
          n: number;
        }
      ).n,
      0,
    );
    assert.deepEqual(await get(four.id), sourceBefore);

    // Apply saved equipment and decoder configuration to the confirmed sibling set.
    const targetIds = [...fourIds.slice(1), blank.id];
    const applyPath = `/api/vozidla/${four.id}/pouzit-nastaveni`;
    await save(
      `/api/vozidla/${targetIds[0]}`,
      {
        notes: 'Keep target note',
        referenceNotes: 'Keep provenance',
        isTemplate: true,
        runningNumber: 'Target identity',
      },
      'PUT',
    );
    await save(
      `/api/vozidla/${targetIds[0]}/dekodery`,
      { dccAddress: 99, decoders: [{ ...decoder, id: 'replaced-decoder', name: 'Old target' }] },
      'PUT',
    );
    await save('/api/vlaky/1/vozidla', { vehicleId: targetIds[0] });
    const allState = () =>
      Object.fromEntries(
        ['vehicles', 'vehicle_decoders', 'decoder_functions', 'train_vehicles', 'vehicle_speed_profiles'].map(
          (table) => [table, sqlite.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()],
        ),
      );
    const beforeApply = allState();
    // A separate connection still sees old values while the write transaction
    // contains the saved result. Response snapshots must use that transaction.
    const snapshotClient = createClient({ url });
    const tx = await snapshotClient.transaction('write');
    try {
      await tx.execute({
        sql: 'UPDATE vehicles SET dcc_address=88,has_lights=1 WHERE id=?',
        args: [targetIds[0]],
      });
      await tx.execute({
        sql: 'UPDATE vehicle_decoders SET cvs=? WHERE vehicle_id=?',
        args: [
          JSON.stringify([{ number: 3, value: 24, cv31: null, cv32: null, note: 'Transaction value' }]),
          targetIds[0],
        ],
      });
      await tx.execute({
        sql: 'UPDATE decoder_functions SET label=? WHERE vehicle_id=?',
        args: ['Transaction function', targetIds[0]],
      });
      const snapshot = await wagonConfigurationSnapshot(tx, [targetIds[0]]);
      assert.equal(snapshot.pieces[0].dccAddress, 88);
      assert.equal(snapshot.pieces[0].hasLights, true);
      assert.deepEqual(snapshot.pieces[0].epochs, [4]);
      assert.equal(snapshot.pieces[0].isTemplate, true);
      assert.equal(snapshot.decoders[0].cvs[0].value, 24);
      assert.equal(snapshot.decoders[0].functions[0].label, 'Transaction function');
      assert.equal(
        (
          sqlite.prepare('SELECT dcc_address FROM vehicles WHERE id=?').get(targetIds[0]) as {
            dcc_address: number;
          }
        ).dcc_address,
        99,
      );
    } finally {
      await tx.rollback();
      tx.close();
      snapshotClient.close();
    }
    assert.deepEqual(allState(), beforeApply);

    for (const invalid of [
      {},
      { targetIds: [] },
      { targetIds: [targetIds[0], targetIds[0]] },
      { targetIds, extra: true },
    ]) {
      assert.equal((await save(applyPath, invalid)).status, 400);
    }
    for (const stale of [targetIds.slice(1), [...targetIds, 20], [...targetIds.slice(1), 20]])
      assert.equal((await save(applyPath, { targetIds: stale })).status, 409);
    assert.equal((await save('/api/vozidla/1/pouzit-nastaveni', { targetIds })).status, 400);
    assert.equal((await save('/api/vozidla/999999/pouzit-nastaveni', { targetIds })).status, 404);
    assert.deepEqual(allState(), beforeApply);
    // Failure after one target was already changed rolls back the whole transaction.
    sqlite.exec(
      `CREATE TRIGGER reject_settings_copy BEFORE UPDATE ON vehicles WHEN NEW.id=${targetIds[1]} BEGIN SELECT RAISE(ABORT, 'test failure'); END;`,
    );
    assert.equal((await save(applyPath, { targetIds })).status, 409);
    assert.deepEqual(allState(), beforeApply);
    sqlite.exec('DROP TRIGGER reject_settings_copy');
    const result = await save(applyPath, { targetIds });
    assert.equal(result.status, 200);
    const applied = await result.json();
    assert.equal(applied.pieces.length, targetIds.length);
    assert.equal(result.headers.get('cache-control'), 'no-store');
    for (const piece of applied.pieces) {
      assert.equal(piece.dccAddress, 70);
      assert.equal(piece.hasLights, true);
      assert.equal(piece.magneticCouplerB, true);
      assert.equal(piece.isWeathered, true);
      assert.deepEqual(piece.epochs, [4]);
    }
    assert.equal(new Set(applied.decoders.map((d: { id: string }) => d.id)).size, targetIds.length);
    const copiedKeys = [
      'dcc_address',
      'magnetic_couplers',
      'magnetic_coupler_a',
      'magnetic_coupler_b',
      'has_tail_lights',
      'has_lights',
      'has_sound_decoder',
      'has_speaker',
      'is_weathered',
    ];
    const afterApply = allState();
    for (const old of beforeApply.vehicles as Record<string, unknown>[]) {
      const current = (afterApply.vehicles as Record<string, unknown>[]).find((row) => row.id === old.id)!;
      if (!targetIds.includes(Number(old.id))) assert.deepEqual(current, old);
      else {
        const expected = { ...old };
        const source = (beforeApply.vehicles as Record<string, unknown>[]).find((row) => row.id === four.id)!;
        for (const key of copiedKeys) expected[key] = source[key];
        assert.deepEqual(current, expected); // IDs, numbers, notes, catalog/group, template status all retained
        const config = await (await request(`/api/vozidla/${old.id}/dekodery`)).json();
        assert.equal(config.decoders.length, 1);
        assert.notEqual(config.decoders[0].id, decoder.id);
        for (const key of Object.keys(decoder).filter((key) => key !== 'id'))
          assert.deepEqual(config.decoders[0][key], decoder[key as keyof typeof decoder]);
      }
    }
    assert.deepEqual(afterApply.train_vehicles, beforeApply.train_vehicles);
    assert.deepEqual(afterApply.vehicle_speed_profiles, beforeApply.vehicle_speed_profiles);
    for (const table of ['vehicle_decoders', 'decoder_functions']) {
      const untouched = (rows: unknown[]) =>
        (rows as Record<string, unknown>[]).filter((row) => !targetIds.includes(Number(row.vehicle_id)));
      assert.deepEqual(untouched(afterApply[table]), untouched(beforeApply[table]));
    }
    // Explicit apply also transfers absence: old decoders and addresses are cleared.
    await save(`/api/vozidla/${four.id}/dekodery`, { dccAddress: null, decoders: [] }, 'PUT');
    await save(
      `/api/vozidla/${four.id}`,
      { editMode: 'piece', hasLights: false, magneticCouplerB: false, isWeathered: false },
      'PUT',
    );
    assert.equal((await save(applyPath, { targetIds })).status, 200);
    for (const id of targetIds) {
      const v = await get(id);
      assert.equal(v.dccAddress, null);
      assert.equal(v.hasLights, false);
      assert.equal(v.magneticCouplerB, false);
      assert.equal(v.isWeathered, false);
      assert.deepEqual((await (await request(`/api/vozidla/${id}/dekodery`)).json()).decoders, []);
    }
  },
);
