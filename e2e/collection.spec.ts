import { test, expect } from './fixtures';
import { fixture } from '../tests/speed-profile-fixture';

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
    for (const path of [
      '/vozy/2',
      '/vozy/2/upravit',
      '/vozy/2/kus/upravit',
      '/soupravy?souprava=1',
      '/lokomotivy/1',
    ]) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('navigation').first()).toBeVisible();
      if (path.startsWith('/soupravy')) {
        await expect(
          page.getByRole('link', { name: /Zobrazit soupravu.*Browser/ }).getByText('27,05 cm'),
        ).toBeInViewport();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    }
  });

for (const theme of ['light', 'dark'])
  test('Release in account menu ' + theme, async ({ page, browser, server }) => {
    const anonymous = await browser.newContext();
    try {
      expect((await anonymous.request.get(server.origin + '/api/verze')).status()).toBe(401);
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

test('Model edits preserve physical settings and piece edits preserve the catalog link', async ({ page }) => {
  const otherBefore = await (await page.request.get('/api/vozidla/2')).json();
  await page.goto('/vozy/3/upravit');
  await expect(page.locator('#piece-dcc-address')).toHaveCount(0);
  await page.locator('#model-manufacturer').selectOption('__custom__');
  await page.locator('#custom-manufacturer').fill('Test model');
  await page.locator('#vehicle-length').fill('152.5');
  await page.getByRole('button', { name: 'Uložit změny' }).click();
  await expect(page).toHaveURL(/vozy\/3$/);
  await page.goto('/vozy/3/kus/upravit');
  await expect(page.locator('#model-manufacturer')).toHaveCount(0);
  await page.locator('#piece-dcc-address').fill('123');
  await page.getByRole('button', { name: 'Uložit změny' }).click();
  await expect(page).toHaveURL(/vozy\/3$/);
  for (const id of [2, 3]) {
    const piece = await (await page.request.get('/api/vozidla/' + id)).json();
    expect(piece.manufacturer).toBe('Test model');
    expect(piece.catalogId).toBe(1);
    expect(piece.lengthOverBuffersMm).toBe(152.5);
    if (id === 3) expect(piece.dccAddress).toBe(123);
    else expect(piece.dccAddress).toBe(otherBefore.dccAddress);
  }
});

test('Gallery reuses a private preview across tabs and keeps full detail artwork', async ({
  page,
  context,
}) => {
  await page.goto('/soupravy');
  const current = async (image: ReturnType<typeof page.locator>) =>
    image.evaluate(async (element: HTMLImageElement) => {
      await element.decode();
      return element.currentSrc;
    });
  const url = await current(page.locator('picture img').first());
  expect(url).toMatch(/\/img\/gallery\/cd-bmee-4x-v3\.webp\?v=[a-f0-9]{16}$/);
  const second = await context.newPage();
  await second.goto('/vozy');
  expect(await current(second.locator('picture img').first())).toBe(url);
  await expect
    .poll(() =>
      second.evaluate(
        (src) =>
          performance.getEntriesByName(src).map((entry) => (entry as PerformanceResourceTiming).transferSize),
        url,
      ),
    )
    .toEqual([0]);
  await page.goto('/vozy/2');
  expect(await current(page.locator('[data-vehicle-zoom] img').first())).toMatch(
    /\/img\/enhanced\/cd-bmee-4x-v3\.webp\?v=[a-f0-9]{16}$/,
  );
  await context.clearCookies();
  await second.goto(url);
  await expect(second).toHaveURL(/\/prihlaseni\?/);
});

test.describe('High density artwork', () => {
  test.use({ deviceScaleFactor: 3 });
  test('uses the 4× gallery preview', async ({ page }) => {
    await page.goto('/soupravy');
    const image = page.locator('picture img').first();
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc))
      .toContain('/img/enhanced/');
  });
});

test('Repeated gallery navigation reuses pages without prefetching vehicle details', async ({ page }) => {
  await page.goto('/soupravy');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.headers().rsc) requests.push(new URL(request.url()).pathname);
  });
  const sections = ['lokomotivy', 'vozy', 'nakladni-vozy', 'soupravy'];
  for (let pass = 0; pass < 2; pass++) {
    for (const section of sections) {
      await page.locator(`nav a[href^="/${section}"].nav-link`).click();
      await expect(page).toHaveURL((url) => url.pathname === '/' + section);
    }
    expect(requests.filter((path) => /^\/(lokomotivy|vozy|nakladni-vozy)\/\d+/.test(path))).toEqual([]);
    if (pass === 0) expect(requests).toContain('/vozy');
    else expect(requests.filter((path) => sections.includes(path.slice(1)))).toEqual([]);
    requests.length = 0;
  }
});
test('Adding a copy invalidates the cached wagon count', async ({ page }) => {
  await page.goto('/soupravy');
  const wagons = page.locator('nav a.nav-link[href^="/vozy"]');
  await wagons.click();
  const other = await page.context().newPage();
  await other.goto('/vozy');
  const selector = 'main a[href="/vozy/2"]';
  const card = page.locator(selector);
  await expect(other.locator(selector)).toContainText('2 ks');
  await expect(card).toContainText('2 ks');
  await card.click();
  await page.getByRole('button', { name: 'Přidat další vůz' }).click();
  await expect(page.locator('[data-piece-id]')).toHaveCount(3);
  await wagons.click();
  await expect(card).toContainText('3 ks');
  await other.bringToFront();
  await expect(other.locator(selector)).toContainText('3 ks');
});

test('Train selection and filters change locally and keep URL history', async ({ page }) => {
  await page.goto('/soupravy');
  const hits: string[] = [];
  page.on('request', (req) => {
    if (req.headers().rsc && !req.headers()['next-router-prefetch']) hits.push(new URL(req.url()).pathname);
  });
  await page.locator('main a[href="/soupravy?souprava=1"]').click();
  await expect(page.locator('aside')).toContainText('Browser');
  await page.locator('main a[href="/soupravy?souprava=2"]').click();
  await expect(page.locator('aside')).toContainText('Order');
  await page.goBack();
  await expect(page.locator('aside')).toContainText('Browser');
  expect(hits.filter((p) => p === '/soupravy')).toEqual([]);
  await page.locator('nav a.nav-link[href^="/lokomotivy"]').click();
  const power = page.getByRole('combobox', { name: 'Pohon' });
  await expect(power).toBeVisible();
  hits.length = 0;
  await power.click();
  await page.getByRole('option', { name: 'Parní' }).click();
  await expect(page.locator('main')).toContainText('Žádné lokomotivy');
  await page.getByRole('button', { name: 'Resetovat filtry' }).click();
  await expect(page.locator('main')).toContainText('362');
  expect(hits.filter((p) => p === '/lokomotivy')).toEqual([]);
});

test('Background overview loading, long reuse and list position', async ({ page }) => {
  const start = Date.now();
  await page.clock.setFixedTime(start);
  const sections = ['lokomotivy', 'vozy', 'nakladni-vozy'];
  const loaded = sections.map((section) =>
    page.waitForResponse((r) => new URL(r.url()).pathname === '/' + section && r.ok(), { timeout: 5000 }),
  );
  await page.goto('/soupravy');
  await Promise.all(loaded);

  const nav = (section: string) => page.locator(`nav a.nav-link[href^="/${section}"]`).click();
  await nav('lokomotivy');
  await expect(page.locator('main')).toContainText('362');
  await page.locator('main').evaluate((el) => (el.style.minHeight = '2200px'));
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(600);
  await nav('vozy');
  await expect(page.locator('main')).toContainText('Bmz');
  const requests: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/lokomotivy') requests.push(r.url());
  });
  await page.clock.setFixedTime(start + 45 * 60 * 1000);
  await nav('lokomotivy');
  await expect(page.locator('main')).toContainText('362');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(600);
  expect(requests).toEqual([]);

  await nav('vozy');
  await expect(page.locator('main')).toContainText('Bmz');
  requests.length = 0;
  await page.clock.setFixedTime(start + 61 * 60 * 1000);
  await nav('lokomotivy');
  await expect(page.locator('main')).toContainText('362');
  await expect.poll(() => requests.length).toBeGreaterThan(0);
});

test('Filter updates label, count and results together and remembers the final URL', async ({ page }) => {
  await page.goto('/lokomotivy?filtry=1');
  const power = page.getByRole('combobox', { name: 'Pohon' });
  await power.click();
  // Check ordering instead of imposing a time limit on slower CI workers.
  await power.evaluate((button) => {
    const observer = new MutationObserver(() => {
      if (button.getAttribute('aria-expanded') === 'false') {
        button.setAttribute('data-label-on-close', button.textContent ?? '');
        button.setAttribute('data-cards-on-close', String(document.querySelectorAll('main a').length));
        button.setAttribute(
          'data-count-on-close',
          button.closest('section')?.querySelector('[role=status]')?.textContent ?? '',
        );
        observer.disconnect();
      }
    });
    observer.observe(button, { attributes: true, attributeFilter: ['aria-expanded'] });
  });
  await page.getByRole('option', { name: 'Parní' }).click();
  await expect(power).toHaveAttribute('data-label-on-close', 'Parní');
  await expect(power).toHaveAttribute('data-cards-on-close', '0');
  await expect(power).toHaveAttribute('data-count-on-close', /^0 \/ /);
  await expect(page).toHaveURL((url) => url.searchParams.get('pohon') === 'steam');
  await expect(page.locator('main')).toContainText('Žádné lokomotivy');
  const nav = page.locator('nav a.nav-link[href^="/lokomotivy"]');
  await expect(nav).toHaveAttribute('href', /pohon=steam/);
  await page.locator('nav a.nav-link[href^="/vozy"]').click();
  await nav.click();
  await expect(power).toHaveText('Parní');
  await page.getByRole('button', { name: 'Resetovat filtry' }).click();
  await expect(power).toHaveText('Pohon: vše');
  await expect(page.locator('main')).toContainText('362');
  await expect(nav).toHaveAttribute('href', '/lokomotivy?filtry=1');
});
