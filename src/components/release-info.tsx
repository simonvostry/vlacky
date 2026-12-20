'use client';
import { useEffect, useState } from 'react';
import { pragueTime } from '@/lib/deployment';

const host = process.env.VLACKY_RELEASE_HOST;
const version = process.env.VLACKY_VERSION;
const revision = process.env.VLACKY_REVISION;
const builtAt = process.env.VLACKY_BUILT_AT!;

export function ReleaseInfo() {
  const [readyAt, setReadyAt] = useState<string | null>(null);
  useEffect(() => {
    if (!host) return;
    const controller = new AbortController();
    fetch('/api/verze', { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.host === host && data.readyAt) setReadyAt(data.readyAt);
      })
      .catch(() => {
        /* Keep the embedded timestamp when offline. */
      });
    return () => controller.abort();
  }, []);
  const time = readyAt ?? builtAt;
  return (
    <div className="px-3 py-2 text-xs leading-5 text-secondary tabular-nums">
      <p title={`Build ${revision}`}>
        Verze <span className="font-mono text-foreground">{version}</span>
      </p>
      <p>
        {readyAt ? 'Nasazeno' : 'Sestaveno'}{' '}
        <time dateTime={time} title="Čas v Praze">
          {pragueTime(time)}
        </time>
      </p>
    </div>
  );
}
