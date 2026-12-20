import { httpFixture, equipmentMigrations } from './http-fixture';
import assert from 'node:assert/strict';
import test from 'node:test';
import { blankDecoder, parseDccConfig, functionLabel } from '../src/lib/decoder-config';

const decoder = (id = 'decoder-one') => ({
  id,
  name: 'Zvuk',
  manufacturer: 'Test',
  model: 'Model',
  address: null,
  soundProject: 'Project',
  manualUrl: 'https://example.com/manual',
  notes: '',
  functions: [
    {
      functionNumber: 0,
      label: 'Světla',
      category: 'light',
      behavior: 'toggle',
      description: 'Čelní světla',
    },
    { functionNumber: 2, label: 'Houkačka', category: 'sound', behavior: 'momentary', description: '' },
  ],
  cvs: [{ number: 259, value: 0, cv31: 16, cv32: 0, note: 'Hlasitost' }],
});
test('a new decoder saves without entering a name and inherits the vehicle address', () => {
  const config = parseDccConfig({ dccAddress: 69, decoders: [blankDecoder()] });
  assert.equal(config.decoders[0].name, 'Dekodér');
  assert.equal(config.decoders[0].address, null);
});
test('function labels are optional and category fallback stays dynamic', () => {
  const d = decoder();
  d.functions[0].label = '';
  const f = parseDccConfig({ dccAddress: 69, decoders: [d] }).decoders[0].functions[0];
  assert.equal(f.label, '');
  assert.equal(functionLabel(f), 'Světla');
  assert.equal(functionLabel({ ...f, category: 'sound' }), 'Zvuk');
  assert.equal(functionLabel({ ...f, label: 'Interiér' }), 'Interiér');
});
test('validates decoder functions, indexed CVs, addresses and manual URLs', () => {
  assert.equal(parseDccConfig({ dccAddress: 3, decoders: [decoder()] }).decoders[0].cvs[0].value, 0);
  for (const address of [0, -1, 10240, 1.5, '3'])
    assert.throws(() => parseDccConfig({ dccAddress: address, decoders: [] }));
  const d = decoder();
  assert.throws(() =>
    parseDccConfig({ dccAddress: null, decoders: [{ ...d, functions: [d.functions[0], d.functions[0]] }] }),
  );
  assert.throws(() =>
    parseDccConfig({ dccAddress: null, decoders: [{ ...d, manualUrl: 'javascript:alert(1)' }] }),
  );
  assert.throws(() =>
    parseDccConfig({ dccAddress: null, decoders: [{ ...d, cvs: [{ ...d.cvs[0], cv32: null }] }] }),
  );
  assert.throws(() => parseDccConfig({ dccAddress: null, decoders: [{ ...d, cvs: [d.cvs[0], d.cvs[0]] }] }));
  assert.throws(() => parseDccConfig({ dccAddress: null, decoders: [d, d] }));
});

test(
  'migration and authenticated decoder CRUD preserve vehicle ownership and atomic saves',
  { timeout: 90_000 },
  async (t) => {
    const { sqlite, migrate, start } = httpFixture(t);
    sqlite.exec(`CREATE TABLE vehicles (id INTEGER PRIMARY KEY, designation TEXT NOT NULL, operator TEXT, type TEXT NOT NULL, wagon_kind TEXT NOT NULL DEFAULT 'passenger', class_type TEXT, image_path TEXT, image_width INTEGER, image_height INTEGER, manufacturer TEXT, catalog_number TEXT, catalog_id INTEGER, catalog_image_id INTEGER, dcc_address INTEGER, is_template INTEGER NOT NULL DEFAULT 0, notes TEXT, created_at TEXT NOT NULL DEFAULT '2026-09-05');
    CREATE TABLE trains (id INTEGER PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'passenger', number TEXT, name TEXT, category TEXT, route TEXT, era TEXT, notes TEXT, created_at TEXT);
    CREATE TABLE train_vehicles (id INTEGER PRIMARY KEY, train_id INTEGER REFERENCES trains(id), vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE CASCADE, position INTEGER, dcc_address_override INTEGER, lighting_decoder_address INTEGER, notes TEXT);
    CREATE TABLE decoder_functions (id INTEGER PRIMARY KEY, vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE CASCADE, function_number INTEGER NOT NULL, label TEXT NOT NULL, description TEXT);
    INSERT INTO vehicles (id, designation, type, dcc_address) VALUES (1, 'Test locomotive', 'loco', 3), (2, 'Test wagon', 'wagon', NULL);
    INSERT INTO decoder_functions (vehicle_id, function_number, label) VALUES (1, 0, 'Legacy lights');
    INSERT INTO trains (id, number) VALUES (1, '123');
    INSERT INTO train_vehicles (id, train_id, vehicle_id, position) VALUES (1, 1, 2, 1);`);
    migrate('decoders', 'decoders');
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM vehicle_decoders').get() as { n: number }).n, 1);
    assert.equal(
      (sqlite.prepare('SELECT decoder_id FROM decoder_functions').get() as { decoder_id: string }).decoder_id,
      'legacy-1',
    );
    migrate('speed-profiles', 'wagon-variants', ...equipmentMigrations);
    const { request, headers, logs } = await start();
    const save = (id: number, body: unknown) =>
      request(`/api/vozidla/${id}/dekodery`, { method: 'PUT', headers, body: JSON.stringify(body) });
    assert.equal((await request('/api/vozidla/1/dekodery', { headers: {} })).status, 401);
    assert.equal((await request('/api/vozidla/999/dekodery')).status, 404);
    assert.equal((await request('/api/dekodery/katalog', { headers: {} })).status, 401);
    const addEntry = async (body: unknown) =>
      request('/api/dekodery/katalog', { method: 'POST', headers, body: JSON.stringify(body) });
    const maker = await (await addEntry({ kind: 'manufacturer', name: 'ESU' })).json();
    const repeated = await (await addEntry({ kind: 'manufacturer', name: '  esu  ' })).json();
    assert.equal(repeated.id, maker.id);
    const model = await (
      await addEntry({ kind: 'model', name: 'LokPilot', manufacturerId: maker.id })
    ).json();
    assert.equal(
      (await (await addEntry({ kind: 'model', name: ' lokpilot ', manufacturerId: maker.id })).json()).id,
      model.id,
    );
    assert.equal((await addEntry({ kind: 'model', name: 'Invalid', manufacturerId: 999999 })).status, 400);
    const maker2 = await (await addEntry({ kind: 'manufacturer', name: 'Other maker' })).json();
    const model2 = await (
      await addEntry({ kind: 'model', name: 'LokPilot', manufacturerId: maker2.id })
    ).json();
    assert.notEqual(model.id, model2.id);
    const original = await (await request('/api/vozidla/1/dekodery')).json();
    assert.equal(original.dccAddress, 3);
    assert.equal(original.decoders[0].functions[0].label, 'Legacy lights');
    const body = {
      dccAddress: 3,
      decoders: [decoder(), { ...decoder('decoder-two'), name: 'Osvětlení', address: 44 }],
    };
    assert.equal((await save(1, body)).status, 200);
    const saved = await (await request('/api/vozidla/1/dekodery')).json();
    assert.equal(saved.decoders.length, 2);
    assert.equal(saved.decoders[1].address, 44);
    assert.equal(saved.decoders[0].cvs[0].value, 0);
    assert.equal(saved.decoders[0].functions[1].behavior, 'momentary');
    assert.equal(
      (await save(2, { dccAddress: 55, decoders: [{ ...decoder('wagon-light'), name: 'Interiér' }] })).status,
      200,
    );
    // Shared addresses and lighting keys are valid; identity remains the physical vehicle ID.
    assert.equal(
      (await save(2, { dccAddress: 3, decoders: [{ ...decoder('wagon-light'), name: 'Interiér' }] })).status,
      200,
    );
    assert.equal((await (await request('/api/vozidla/1/dekodery')).json()).dccAddress, 3);
    assert.equal((await (await request('/api/vozidla/2/dekodery')).json()).dccAddress, 3);
    assert.equal(
      (await save(2, { dccAddress: 55, decoders: [{ ...decoder('wagon-light'), name: 'Interiér' }] })).status,
      200,
    );
    const linked = {
      ...decoder('wagon-light'),
      catalogModelId: model.id,
      manufacturer: 'ignored',
      model: 'ignored',
    };
    linked.functions[0].label = '';
    assert.equal((await save(2, { dccAddress: 55, decoders: [linked] })).status, 200);
    const resolved = await (await request('/api/vozidla/2/dekodery')).json();
    assert.equal(resolved.decoders[0].manufacturer, 'ESU');
    assert.equal(resolved.decoders[0].model, 'LokPilot');
    assert.equal(resolved.decoders[0].catalogModelId, model.id);
    assert.equal(resolved.decoders[0].functions[0].label, '');
    assert.equal(
      (await save(2, { dccAddress: 55, decoders: [{ ...linked, catalogModelId: 999999 }] })).status,
      409,
    );
    assert.deepEqual(await (await request('/api/vozidla/2/dekodery')).json(), resolved);
    // Another vehicle cannot take an existing decoder ID, and its original data survives the failed save.
    assert.equal((await save(2, { dccAddress: 99, decoders: [decoder()] })).status, 409);
    const wagon = await (await request('/api/vozidla/2/dekodery')).json();
    assert.equal(wagon.dccAddress, 55);
    assert.equal(wagon.decoders[0].id, 'wagon-light');
    assert.equal(
      (await save(1, { ...body, decoders: [{ ...decoder(), manualUrl: 'javascript:alert(1)' }] })).status,
      400,
    );
    assert.equal((await (await request('/api/vozidla/1/dekodery')).json()).decoders.length, 2);
    for (const page of ['/lokomotivy/1', '/vozy/2', '/dcc', '/soupravy?souprava=1', '/soupravy/1']) {
      const response = await request(page);
      assert.equal(response.status, 200, `${page}\n${logs()}`);
      const html = await response.text();
      assert.ok(
        html.includes(
          page === '/dcc'
            ? '55'
            : page.startsWith('/soupravy')
              ? 'Test wagon'
              : page.startsWith('/vozy')
                ? 'LokPilot'
                : 'Dekodéry a DCC funkce',
        ),
      );
    }
    const combined = (body: unknown) =>
      request('/api/vozidla/2/konfigurace', { method: 'PUT', headers, body: JSON.stringify(body) });
    const rowBefore = await (await request('/api/vozidla/2')).json();
    const oneBefore = await (await request('/api/vozidla/1/dekodery')).json();
    const combinedResult = await combined({
      piece: { dccAddress: 69, hasTailLights: true, magneticCouplerB: true },
      decoders: resolved.decoders,
    });
    assert.equal(combinedResult.status, 200);
    const unified = await combinedResult.json();
    assert.equal(unified.vehicle.dccAddress, 69);
    assert.equal(unified.vehicle.hasTailLights, true);
    assert.equal(unified.vehicle.magneticCouplerB, true);
    assert.equal(unified.vehicle.wagonVariantId, rowBefore.wagonVariantId);
    assert.deepEqual(unified.decoders[0].cvs, resolved.decoders[0].cvs);
    for (const decoders of [[{ ...linked, catalogModelId: 999999 }], [decoder()]]) {
      assert.equal((await combined({ piece: { dccAddress: 88, hasLights: true }, decoders })).status, 409);
      assert.deepEqual(await (await request('/api/vozidla/2')).json(), unified.vehicle);
      assert.deepEqual((await (await request('/api/vozidla/2/dekodery')).json()).decoders, unified.decoders);
    }
    assert.equal((await combined({ piece: { operator: 'Wrong' }, decoders: resolved.decoders })).status, 400);
    assert.equal((await combined({ piece: { dccAddress: 0 } })).status, 400);
    assert.equal((await combined({ piece: { dccAddress: 70 } })).status, 200);
    assert.deepEqual((await (await request('/api/vozidla/2/dekodery')).json()).decoders, unified.decoders);
    assert.deepEqual(await (await request('/api/vozidla/1/dekodery')).json(), oneBefore);
    assert.equal(
      (
        await request('/api/vlaky/1/vozidla', {
          method: 'PUT',
          headers,
          body: JSON.stringify({ action: 'update', trainVehicleId: 1, lightingDecoderAddress: 8 }),
        })
      ).status,
      400,
    );
    assert.equal((await save(1, { dccAddress: null, decoders: [] })).status, 200);
    assert.equal(
      (
        sqlite.prepare('SELECT COUNT(*) AS n FROM decoder_functions WHERE vehicle_id = 1').get() as {
          n: number;
        }
      ).n,
      0,
    );
    assert.equal((await request('/api/vozidla/2', { method: 'DELETE', headers })).status, 409);
    const assignment = sqlite.prepare('SELECT id FROM train_vehicles WHERE vehicle_id=2').get() as {
      id: number;
    };
    assert.equal(
      (
        await request('/api/vlaky/1/vozidla', {
          method: 'DELETE',
          headers,
          body: JSON.stringify({ trainVehicleId: assignment.id }),
        })
      ).status,
      200,
    );
    assert.equal((await request('/api/vozidla/2', { method: 'DELETE', headers })).status, 200);
    assert.equal(
      (
        sqlite.prepare('SELECT COUNT(*) AS n FROM vehicle_decoders WHERE vehicle_id = 2').get() as {
          n: number;
        }
      ).n,
      0,
    );
    assert.equal(
      (
        sqlite.prepare('SELECT COUNT(*) AS n FROM decoder_functions WHERE vehicle_id = 2').get() as {
          n: number;
        }
      ).n,
      0,
    );
  },
);
