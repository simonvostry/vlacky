import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { startTestServer } from './test-server';
// Run after `npm run build`. A separate server uses disposable auth settings.
// The database URL deliberately points to an unreachable local endpoint so a
// regression in an API guard can never write to the real collection.
test(
  'production server protects pages, images, API methods and session integrity',
  { timeout: 90_000 },
  async (t) => {
    const { origin, secret, owner, cookie, stop } = await startTestServer();
    t.after(stop);
    const request = (path: string, options: RequestInit = {}) =>
      fetch(origin + path, { redirect: 'manual', ...options });
    for (const [path, contentType] of [
      ['/favicon.ico', 'image/'],
      ['/icon.png', 'image/png'],
      ['/apple-icon.png', 'image/png'],
    ]) {
      const response = await request(path);
      assert.equal(response.status, 200, `${path} must load before login`);
      assert.ok(response.headers.get('content-type')?.startsWith(contentType));
      assert.ok((await response.arrayBuffer()).byteLength > 0);
    }
    for (const path of ['/icon.png/private', '/img/icon.png', '/apple-icon.png/private', '/faviconXico']) {
      const response = await request(path);
      assert.equal(
        new URL(response.headers.get('location')!, origin).pathname,
        '/prihlaseni',
        `${path} must remain protected`,
      );
    }
    for (const path of [
      '/',
      '/katalog',
      '/katalog/1',
      '/lokomotivy',
      '/lokomotivy/1',
      '/lokomotivy/1/upravit',
      '/lokomotivy/novy',
      '/nakladni-vozy',
      '/nakladni-vozy/1',
      '/nakladni-vozy/1/upravit',
      '/nakladni-vozy/1/kus/upravit',
      '/nakladni-vozy/novy',
      '/vozy',
      '/vozy/1',
      '/vozy/1/upravit',
      '/vozy/1/kus/upravit',
      '/vozy/novy',
      '/soupravy',
      '/soupravy/1',
      '/soupravy/1/upravit',
      '/soupravy/novy',
      '/vozidla',
      '/vozidla/1',
      '/vozidla/1/upravit',
      '/vozidla/novy',
      '/dcc',
      '/img/cd-bmee.gif',
      '/img/gallery/cd-bmee-4x-v3.webp',
    ]) {
      const response = await request(path);
      assert.ok([302, 303, 307].includes(response.status), `${path}: ${response.status}`);
      const location = new URL(response.headers.get('location')!, origin);
      assert.equal(location.pathname, '/prihlaseni');
      assert.equal(location.searchParams.get('callbackUrl'), path);
    }
    for (const [path, methods] of [
      ['/api/varianty-vozu/1', ['PUT']],
      ['/api/vozidla/1/kopie', ['POST']],
      ['/api/vozidla/1/pouzit-nastaveni', ['POST']],
      ['/api/vozidla/1/dekodery', ['GET', 'PUT']],
      ['/api/vozidla/1/konfigurace', ['PUT']],
      ['/api/dekodery/katalog', ['GET', 'POST']],
      ['/api/vozidla', ['GET', 'POST']],
      ['/api/vozidla/1', ['GET', 'PUT', 'DELETE']],
      ['/api/vlaky', ['GET', 'POST']],
      ['/api/vlaky/1', ['GET', 'PUT', 'DELETE']],
      ['/api/vlaky/1/vozidla', ['POST', 'PUT', 'DELETE']],
    ] as const) {
      for (const method of methods) {
        const response = await request(path, {
          method,
          headers: { 'x-middleware-subrequest': 'proxy:proxy:proxy:proxy:proxy' },
        });
        assert.equal(response.status, 401, `${method} ${path}`);
        assert.deepEqual(await response.json(), { error: 'Unauthorized' });
      }
    }
    for (const invalid of [
      await cookie('stranger@example.com', true),
      await cookie(owner, false),
      await cookie(owner, true, 'wrong-secret'),
      await cookie(owner, true, secret, -3600),
    ]) {
      assert.equal((await request('/api/vozidla', { headers: { cookie: invalid } })).status, 401);
      assert.equal(await (await request('/api/auth/session', { headers: { cookie: invalid } })).json(), null);
    }
    const valid = await cookie(owner, true);
    const session = await (await request('/api/auth/session', { headers: { cookie: valid } })).json();
    assert.equal(session.user.email, owner);
    assert.equal((await request('/img/cd-bmee.gif', { headers: { cookie: valid } })).status, 200);
    const path = '/img/gallery/cd-bmee-4x-v3.webp';
    const version = createHash('sha256')
      .update(readFileSync('public' + path))
      .digest('hex')
      .slice(0, 16);
    const asset = path + '?v=' + version;
    for (const url of [path, path + '?v=old']) {
      const result = await request(url, { headers: { cookie: valid } });
      assert.equal(result.headers.get('cache-control'), 'private, max-age=0');
    }
    const marker = 'vlacky-session-renewed=1';
    const anonymous = await request(asset, { headers: { cookie: marker } });
    assert.equal(new URL(anonymous.headers.get('location')!, origin).pathname, '/prihlaseni');
    assert.doesNotMatch(anonymous.headers.get('cache-control') ?? '', /max-age=604800/);
    const image = await request(asset, { headers: { cookie: valid + '; ' + marker } });
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/webp');
    assert.equal(image.headers.get('cache-control'), 'private, max-age=604800');
    assert.match(image.headers.get('vary') ?? '', /cookie/i);
    assert.ok(!image.headers.getSetCookie().some((c) => c.startsWith('authjs.session-token=')));
    assert.ok(image.headers.getSetCookie().some((c) => c.startsWith('authjs.csrf-token=')));
    const fresh = await request(asset, { headers: { cookie: valid } });
    assert.ok(fresh.headers.getSetCookie().some((c) => c.startsWith(marker)));
    assert.ok(fresh.headers.getSetCookie().some((c) => c.startsWith('authjs.session-token=')));
    const login = await request('/prihlaseni?callbackUrl=%2Fsoupravy%2F1', { headers: { cookie: valid } });
    assert.equal(new URL(login.headers.get('location')!, origin).pathname, '/soupravy/1');
    const oauth = await request('/api/auth/callback/google?code=fake&state=fake');
    assert.ok([302, 303].includes(oauth.status));
    assert.equal(new URL(oauth.headers.get('location')!, origin).pathname, '/prihlaseni');
    const html = await (await request('/prihlaseni')).text();
    assert.ok(html.includes('rel="icon"') && html.includes('/icon.png'));
    assert.ok(html.includes('rel="apple-touch-icon"') && html.includes('/apple-icon.png'));
    assert.ok(html.includes('Přihlásit se přes Google'));
    assert.ok(!html.includes(owner));
    assert.ok(!html.includes(secret));
  },
);
