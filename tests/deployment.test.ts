import test from 'node:test';
import assert from 'node:assert/strict';
import { deploymentTime, pragueTime } from '../src/lib/deployment';

test('a redeploy only uses the matching successful Vercel release', async () => {
  const sha = 'a'.repeat(40);
  const records = [1, 2].map((id) => ({ id, creator: { login: 'vercel[bot]' } }));
  const response = async (url: Parameters<typeof fetch>[0]) =>
    Response.json(
      String(url).includes('?')
        ? records
        : [
            {
              state: 'pending',
              environment_url: 'https://app.vercel.app',
              created_at: '2026-01-03T13:00:00Z',
            },
            {
              state: 'success',
              environment_url: String(url).endsWith('/1/statuses')
                ? 'https://other.vercel.app'
                : 'https://app.vercel.app',
              created_at: '2026-01-03T12:00:00Z',
            },
          ],
    );
  assert.equal(await deploymentTime(sha, 'app.vercel.app', response), '2026-01-03T12:00:00Z');
  assert.equal(await deploymentTime(sha, 'missing.vercel.app', response), null);
  assert.equal(
    await deploymentTime(sha, 'app.vercel.app', async () => {
      throw new Error('offline');
    }),
    null,
  );
});
test('Prague timestamps respect DST and midnight', () => {
  assert.match(pragueTime('2026-01-01T23:05:00Z'), /2\.\s*1\.\s*2026.*00:05/);
  assert.match(pragueTime('2026-07-01T23:05:00Z'), /2\.\s*7\.\s*2026.*01:05/);
});

import { remoteVersion } from '../scripts/release-version';
test('shallow deployment counts all commits including the first one', async () => {
  const sha = 'b'.repeat(40);
  const version = await remoteVersion(sha, async (url) => {
    assert.ok(String(url).includes('...' + sha + '?'));
    return Response.json({ status: 'ahead', ahead_by: 86 });
  });
  assert.equal(version, '0.87');
  await assert.rejects(remoteVersion(sha, async () => Response.json({ status: 'diverged', ahead_by: 2 })));
});
