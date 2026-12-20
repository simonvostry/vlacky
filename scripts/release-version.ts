import { execFileSync } from 'node:child_process';

// The initial commit is version 0.1. Count all reachable commits, including it.
const root = '11043856ec4df267b104aff51ff76ba82f3e4c40';
export async function remoteVersion(sha: string, request = fetch) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid revision');
  const response = await request(
    'https://api.github.com/repos/simonvostry/vlacky/compare/' + root + '...' + sha + '?per_page=1',
    { signal: AbortSignal.timeout(8000) },
  );
  if (!response.ok) throw new Error('GitHub comparison failed: ' + response.status);
  const data = await response.json();
  if (
    !['ahead', 'identical'].includes(data.status) ||
    !Number.isSafeInteger(data.ahead_by) ||
    data.ahead_by < 0
  )
    throw new Error('Incomplete commit history');
  return '0.' + (data.ahead_by + 1);
}

export async function releaseVersion() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  const git = (...args: string[]) =>
    execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    if (git('rev-parse', '--is-shallow-repository') === 'false') {
      return '0.' + git('rev-list', '--count', sha || 'HEAD');
    }
  } catch {
    /* Vercel may omit Git metadata. */
  }
  if (sha && process.env.VERCEL_ENV === 'production') return remoteVersion(sha);
  return 'vývojová';
}
