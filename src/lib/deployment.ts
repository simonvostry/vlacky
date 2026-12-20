const deployments = 'https://api.github.com/repos/simonvostry/vlacky/deployments';

// A commit can be deployed more than once. Match the immutable Vercel URL too.
export async function deploymentTime(sha: string, host: string, request = fetch) {
  if (!/^[0-9a-f]{40}$/.test(sha) || !host.endsWith('.vercel.app')) return null;
  const signal = AbortSignal.timeout(3500);
  async function read(url: string) {
    const response = await request(url, { signal, cache: 'no-store' });
    if (!response.ok) return [];
    return await response.json();
  }
  try {
    const records = await read(deployments + '?sha=' + sha + '&environment=Production&per_page=5');
    for (const record of records) {
      if (record.creator?.login !== 'vercel[bot]' || !Number.isSafeInteger(record.id)) continue;
      const statuses = await read(deployments + '/' + record.id + '/statuses');
      for (const status of statuses) {
        if (
          status.state === 'success' &&
          status.environment_url === 'https://' + host &&
          typeof status.created_at === 'string' &&
          Number.isFinite(Date.parse(status.created_at))
        )
          return status.created_at as string;
      }
    }
  } catch {
    // Offline, timeout or malformed response. The menu still has its build stamp.
  }
  return null;
}

export function pragueTime(iso: string) {
  return new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}
