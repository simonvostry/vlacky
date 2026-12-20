import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { encode } from 'next-auth/jwt';
import Database from 'better-sqlite3';
import { createTestDatabase } from '../scripts/test-database';
import { fixture } from '../tests/speed-profile-fixture';

const origin = 'http://127.0.0.1:3137';
const secret = randomBytes(48).toString('hex'),
  email = 'browser@example.invalid',
  salt = 'authjs.session-token';
let file: string, server: ReturnType<typeof spawn>, token: string;
test.beforeAll(async () => {
  file = await createTestDatabase();
  const db = new Database(file);
  try {
    db.exec(`
 INSERT INTO vehicle_catalog (id,designation,full_designation,operator,wagon_family,type,scraped_at) VALUES (1,'Bmz','Bmz Test','ČD','Test','wagon','test');
 INSERT INTO wagon_variants(id) VALUES(1);
 INSERT INTO vehicles(id,designation,type,wagon_variant_id,catalog_id,created_at) VALUES
 (1,'362','loco',NULL,NULL,'test'),(2,'Bmz','wagon',1,1,'test'),(3,'Bmz','wagon',1,1,'test'),(4,'Uacs','wagon',NULL,NULL,'test');
 UPDATE vehicles SET wagon_kind='freight' WHERE id=4;
 INSERT INTO trains(id,number,name,created_at) VALUES (1,'70','Browser','test'),(2,'71','Order','test');
 INSERT INTO train_vehicles(train_id,vehicle_id,position) VALUES (1,1,1),(1,2,2);
 `);
  } finally {
    db.close();
  }
  token = await encode({ secret, salt, token: { sub: 'test', email, googleEmailVerified: true } });
  server = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3137'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        AUTH_SECRET: secret,
        AUTH_URL: origin,
        AUTH_ALLOWED_EMAIL: email,
        AUTH_TRUST_HOST: 'true',
        AUTH_GOOGLE_ID: 'test',
        AUTH_GOOGLE_SECRET: 'test',
        VLACKY_MCP_TOKEN: secret,
        TURSO_DATABASE_URL: 'file:' + file,
        TURSO_AUTH_TOKEN: 'test-only',
      },
    },
  );
  await expect
    .poll(
      async () => {
        if (server.exitCode !== null) throw new Error('Test server exited');
        return fetch(origin + '/prihlaseni')
          .then((r) => r.status)
          .catch(() => 0);
      },
      { timeout: 15000 },
    )
    .toBe(200);
});
test.afterAll(async () => {
  if (server && server.exitCode === null) {
    const exit = once(server, 'exit');
    server.kill();
    await exit;
  }
  if (file) rmSync(dirname(file), { recursive: true, force: true });
});
test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: salt, value: token, url: origin }]);
});

for (const [section, name] of [
  ['lokomotivy', 'E2E Loko'],
  ['vozy', 'E2E Vůz'],
]) {
  test('Create ' + section, async ({ page }) => {
    await page.goto('/' + section + '/novy');
    await page.getByPlaceholder('Amz 61, 362...').fill(name);
    await page.getByRole('button', { name: 'Vytvořit vozidlo' }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  });
}
test('Equipment is saved only on the chosen copy', async ({ page }) => {
  await page.goto('/vozy/3');
  const row = page.locator('[data-piece-id="3"]');
  await row.getByRole('button', { name: 'Upravit vůz 2' }).click();
  await row.getByRole('button', { name: 'Koncová světla' }).click();
  await row.getByRole('button', { name: 'Uložit', exact: true }).click();
  await expect(row.getByText('Uloženo.')).toBeVisible();
  await page.reload();
  await expect(row.getByRole('img', { name: /koncová světla: Ano/i })).toBeVisible();
  await expect(
    page.locator('[data-piece-id="2"]').getByRole('img', { name: /koncová světla: Ne/i }),
  ).toBeVisible();
});
test('Decoder and function survive reload', async ({ page }) => {
  await page.goto('/nakladni-vozy/4');
  await page.getByRole('button', { name: 'Upravit vůz', exact: true }).click();
  await page.getByLabel('DCC adresa', { exact: true }).fill('47');
  await page.getByRole('button', { name: /Přidat dekodér/ }).click();
  await page.getByRole('button', { name: /Přidat funkci/ }).click();
  await page.getByLabel('Vlastní název (volitelný)').fill('Náklad');
  await page.getByRole('button', { name: 'Uložit', exact: true }).click();
  await expect(page.getByText('Uloženo.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('DCC 47 — F0 Náklad')).toBeVisible();
});
test('Speaker shows the decoder override and function on the train', async ({ page }) => {
  const response = await page.request.put('/api/vozidla/2/konfigurace', {
    data: {
      piece: { dccAddress: 44, hasSoundDecoder: true },
      decoders: [
        {
          id: 'audio',
          name: 'Zvuk',
          address: 88,
          manufacturer: '',
          model: '',
          notes: '',
          soundProject: '',
          manualUrl: '',
          cvs: [],
          functions: [
            { functionNumber: 1, label: 'Motor', category: 'sound', behavior: 'toggle', description: '' },
          ],
        },
      ],
    },
  });
  expect(response.ok()).toBeTruthy();
  await page.goto('/vozy/2');
  const row = page.locator('[data-piece-id="2"]');
  await row.getByRole('button', { name: 'Upravit vůz 1' }).click();
  await row.getByRole('button', { name: 'Vestavěný reproduktor' }).click();
  await row.getByRole('button', { name: 'Uložit', exact: true }).click();
  await expect(row.getByText('Uloženo.')).toBeVisible();
  await page.goto('/soupravy/1');
  await expect(page.getByText('Zvuk · DCC 88 · F1 Motor')).toBeVisible();
  await expect(page.getByText(/zařaďte hned za lokomotivu/)).toHaveCount(0);
});
test('Compose and reorder a train', async ({ page }) => {
  await page.goto('/soupravy/2');
  const rows = page.locator('tbody tr');
  for (const [i, key] of ['variant:1', 'vehicle:1'].entries()) {
    await page.getByLabel('Vozidlo k přidání do soupravy').selectOption(key);
    await page.getByRole('button', { name: 'Přidat', exact: true }).click();
    await expect(rows).toHaveCount(i + 1);
  }
  await rows.last().getByLabel('Posunout vůz nahoru').click();
  await expect(rows.first()).toContainText('362');
  await page.reload();
  await expect(rows.last()).toContainText('Bmz');
});
test('Profile import preserves both directions at stored precision', async ({ page }) => {
  await page.goto('/lokomotivy/1');
  await page.getByRole('button', { name: 'Přidat / importovat' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'profile.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await expect(page.getByLabel('Datum měření')).toHaveValue(fixture.measuredOn);
  await page.getByRole('button', { name: 'Uložit změny' }).click();
  await expect(page.getByText('Rychlostní profil uložen.')).toBeVisible();
  await page.reload();
  const href = await page.locator('a[download$=".json"]').getAttribute('href');
  const saved = JSON.parse(decodeURIComponent(href!.split(',')[1]));
  expect((saved.profile ?? saved).points).toEqual(fixture.points);
});
test('Navigate between catalog, physical wagon and composition', async ({ page }) => {
  await page.goto('/vozy/2');
  await page.getByRole('link', { name: /Bmz Test v katalogu/ }).click();
  await expect(page).toHaveURL(/katalog\/1$/);
  await page.goBack();
  await page.getByRole('link', { name: /Zobrazit v soupravě.*Browser/ }).click();
  await expect(page.locator('section[aria-label="Detail soupravy"]:visible')).toContainText('Bmz');
});
for (const theme of ['light', 'dark'])
  test('Narrow layout ' + theme, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((t) => localStorage.setItem('vlacky-theme', t), theme);
    for (const path of ['/vozy/2', '/soupravy?souprava=1', '/lokomotivy/1']) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('navigation').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    }
  });

for (const theme of ['light', 'dark'])
  test('Release in account menu ' + theme, async ({ page, browser }) => {
    const anonymous = await browser.newContext();
    try {
      expect((await anonymous.request.get(origin + '/api/verze')).status()).toBe(401);
    } finally {
      await anonymous.close();
    }
    await page.setViewportSize({ width: theme === 'dark' ? 360 : 1280, height: 740 });
    await page.addInitScript((t) => localStorage.setItem('vlacky-theme', t), theme);
    await page.goto('/vozy/2');
    const button = page.getByRole('button', { name: /Nastavení a účet/ });
    await button.click();
    const menu = page.getByRole('dialog', { name: 'Nastavení a účet' });
    await expect(menu.getByText(/^Verze (0\.\d+|vývojová)$/)).toBeVisible();
    await expect(menu.getByText(/^Sestaveno /)).toContainText(/\d{4}.*\d\d:\d\d/);
    const stamp = await menu.locator('time').getAttribute('datetime');
    await expect(menu.getByRole('button', { name: 'Odhlásit se' })).toBeInViewport();
    expect(await menu.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await page.reload();
    await button.click();
    await expect(menu.locator('time')).toHaveAttribute('datetime', stamp!);
  });

test('Failed save and delete keep the train editor open', async ({ page }) => {
  await page.goto('/soupravy/1/upravit');
  await page.route('**/api/vlaky/1', (route) =>
    route.fulfill({ status: 409, json: { error: 'Změna odmítnuta' } }),
  );
  await page.locator('textarea').fill('Neuložená poznámka');
  await page.getByRole('button', { name: 'Uložit změny' }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Změna odmítnuta');
  page.once('dialog', (dialog) => dialog.accept());
  const response = page.waitForResponse((r) => r.request().method() === 'DELETE');
  await page.getByRole('button', { name: 'Smazat', exact: true }).click();
  await response;
  await expect(page.locator('form').getByRole('alert')).toHaveText('Změna odmítnuta');
  await expect(page.locator('textarea')).toHaveValue('Neuložená poznámka');
  await expect(page).toHaveURL(/soupravy\/1\/upravit$/);
});
