import { httpFixture, equipmentMigrations } from './http-fixture';
import { parse } from 'node-html-parser';
import assert from 'node:assert/strict';
import test from 'node:test';

test(
  'freight migration, separate collections, shared locomotives and preservation',
  { timeout: 90_000 },
  async (t) => {
    const { sqlite, migrate, start } = httpFixture(t);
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
    migrate('wagon-variants', ...equipmentMigrations);
    const { request, save, bearer, logs } = await start();
    const wagonResponse = await save('/api/vozidla', {
      designation: 'Freight test Eanos',
      type: 'wagon',
      wagonKind: 'freight',
      dccAddress: 55,
    });
    assert.equal(wagonResponse.status, 201, logs());
    const wagon = await wagonResponse.json();
    assert.equal(wagon.isTemplate, false);
    assert.equal(wagon.wagonKind, 'freight');
    const trainResponse = await save('/api/vlaky', { name: 'Freight test train', kind: 'freight' });
    assert.equal(trainResponse.status, 201);
    const train = await trainResponse.json();
    const pathTrain = '/api/vlaky/' + train.id;
    const edit = async (body: unknown) => save(pathTrain, body, 'PUT');
    assert.equal((await edit({ notes: 'test', route: 'A–B', number: '123' })).status, 200);
    const partial = await (await edit({ notes: null })).json();
    assert.equal(partial.notes, null);
    assert.equal(partial.route, 'A–B');
    assert.equal(partial.number, '123');
    assert.equal(partial.name, train.name);
    assert.equal((await (await edit({ route: '' })).json()).route, null);
    for (const invalid of [{ name: 3 }, { kind: null }, { id: 1 }, {}, null])
      assert.equal((await edit(invalid)).status, 400);
    assert.equal((await request(pathTrain, { method: 'PUT', body: '{' })).status, 400);
    assert.equal((await request(pathTrain + 'x', { method: 'DELETE' })).status, 400);
    assert.equal((await request('/api/vlaky/999999', { method: 'DELETE' })).status, 404);
    assert.equal(
      (await save(pathTrain + '/vozidla', { action: 'update', trainVehicleId: 1 }, 'PUT')).status,
      400,
    );
    for (const vehicleId of [1, wagon.id])
      assert.equal((await save(`/api/vlaky/${train.id}/vozidla`, { vehicleId })).status, 201);
    const passengerHtml = await (await request('/vozy')).text();
    const freightHtml = await (await request('/nakladni-vozy')).text();
    assert.ok(passengerHtml.includes('Test wagon'));
    assert.ok(!passengerHtml.includes('Freight test Eanos'));
    assert.ok(freightHtml.includes('Freight test Eanos'));
    assert.ok(!freightHtml.includes('Test wagon'));
    // Hydration data includes the other categories for local filtering.
    const renderedList = async (url: string) =>
      parse(await (await request(url)).text()).querySelector('main')!.text;
    assert.ok(!(await renderedList('/soupravy?druh=passenger')).includes('Freight test train'));
    assert.ok((await renderedList('/soupravy?druh=freight')).includes('Freight test train'));
    for (const page of [
      '/nakladni-vozy/novy',
      `/nakladni-vozy/${wagon.id}`,
      `/nakladni-vozy/${wagon.id}/upravit`,
      `/soupravy/${train.id}`,
      '/katalog?typ=freight',
      '/soupravy/novy?druh=freight',
      '/dcc',
    ]) {
      const response = await request(page);
      assert.equal(response.status, 200, `${page}\n${logs()}`);
    }
    const freightCatalog = await renderedList('/katalog?typ=freight');
    assert.ok(freightCatalog.includes('Catalog freight'));
    assert.ok(!freightCatalog.includes('Catalog passenger'));
    const catalogDetail = parse(await (await request('/katalog/2')).text());
    const addLink = catalogDetail.querySelector('a[href^="/nakladni-vozy/novy?"]')!;
    assert.ok(addLink);
    const catalogForm = parse(await (await request(addLink.getAttribute('href')!)).text());
    assert.equal(
      catalogForm.querySelector('#vehicle-type option[selected]')?.getAttribute('value'),
      'freight',
    );
    assert.equal((await request(`/vozy/${wagon.id}`, { redirect: 'manual' })).status, 307);
    const manager = await (await request(`/soupravy/${train.id}`)).text();
    const picker = parse(manager).querySelector('select[aria-label="Vozidlo k přidání do soupravy"]')!;
    assert.ok(picker.text.includes('Test locomotive'));
    assert.ok(picker.text.includes('Freight test Eanos'));
    assert.ok(!picker.text.includes('Test wagon'));
    assert.equal(
      (await save('/api/vozidla', { designation: 'Invalid', type: 'wagon', wagonKind: 'wrong' })).status,
      400,
    );
    assert.equal((await save('/api/vlaky', { kind: 'wrong' })).status, 400);
    assert.equal((await save(`/api/vozidla/${wagon.id}`, { ...wagon, wagonKind: null }, 'PUT')).status, 400);
    // Legacy clients omitting classification must not move freight back to passenger.
    const { wagonKind: omittedKind, ...legacyWagon } = wagon;
    void omittedKind;
    const updated = await (await save(`/api/vozidla/${wagon.id}`, legacyWagon, 'PUT')).json();
    assert.equal(updated.wagonKind, 'freight');
    const oldWagon = await (await request('/api/vozidla/2')).json();
    const { catalogId: omittedCatalog, catalogImageId: omittedImage, ...legacyEdit } = oldWagon;
    void omittedCatalog;
    void omittedImage;
    const preserved = await (await save('/api/vozidla/2', legacyEdit, 'PUT')).json();
    assert.equal(preserved.catalogId, 1);
    assert.equal(preserved.catalogImageId, 1);
    assert.equal(
      (await (await save(`/api/vlaky/${train.id}`, { name: train.name }, 'PUT')).json()).kind,
      'freight',
    );
    const snapshot = await (
      await request('/api/integrations/v1/snapshot', { headers: { authorization: `Bearer ${bearer}` } })
    ).json();
    assert.equal(snapshot.schemaVersion, '1.7');
    assert.equal(snapshot.vehicles.find((v: { id: number }) => v.id === wagon.id).wagonKind, 'freight');
    assert.equal(snapshot.vehicles.find((v: { id: number }) => v.id === 1).wagonKind, null);
    assert.equal(snapshot.trains.find((t: { id: number }) => t.id === train.id).kind, 'freight');
    assert.equal(
      (sqlite.prepare("SELECT COUNT(*) AS n FROM vehicles WHERE type='loco'").get() as { n: number }).n,
      1,
    );
    assert.equal(
      (
        sqlite.prepare('SELECT COUNT(*) AS n FROM decoder_functions WHERE vehicle_id=1').get() as {
          n: number;
        }
      ).n,
      1,
    );
  },
);
