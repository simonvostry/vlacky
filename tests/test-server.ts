import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { encode } from 'next-auth/jwt';
import { requireTestFile } from '../scripts/test-database';

const host = '127.0.0.1';
async function freePort() {
  const socket = createServer().listen(0, host);
  await once(socket, 'listening');
  const address = socket.address();
  socket.close();
  await once(socket, 'close');
  if (!address || typeof address === 'string') throw new Error('No local port');
  return address.port;
}

// Never inherit actual collection credentials, even when testing failed authentication.
export async function startTestServer(file?: string) {
  const database = file ? 'file:' + requireTestFile(file) : 'http://127.0.0.1:1';
  const port = await freePort();
  const origin = 'http://' + host + ':' + port;
  const secret = randomBytes(48).toString('base64url');
  const bearer = randomBytes(32).toString('base64url');
  const owner = 'owner@example.invalid';
  const salt = 'authjs.session-token';
  const cookie = async (email: string, verified: boolean, signingSecret = secret, maxAge = 3600) => {
    const token = await encode({
      secret: signingSecret,
      salt,
      maxAge,
      token: { sub: 'test', email, googleEmailVerified: verified },
    });
    return salt + '=' + token;
  };
  const headers = { cookie: await cookie(owner, true), 'Content-Type': 'application/json' };
  const server = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-H', host, '-p', String(port)],
    {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        AUTH_SECRET: secret,
        AUTH_ALLOWED_EMAIL: owner,
        AUTH_GOOGLE_ID: 'test',
        AUTH_GOOGLE_SECRET: 'test',
        AUTH_TRUST_HOST: 'true',
        AUTH_URL: origin,
        VLACKY_PUBLIC_URL: origin,
        VLACKY_MCP_TOKEN: bearer,
        TURSO_DATABASE_URL: database,
        TURSO_AUTH_TOKEN: 'test-only',
      },
      stdio: 'pipe',
    },
  );
  let logs = '';
  const capture = (chunk: Buffer) => {
    logs = (logs + chunk).slice(-16000);
  };
  server.stdout.on('data', capture);
  server.stderr.on('data', capture);
  const exited = once(server, 'close');
  async function stop() {
    if (server.exitCode === null && server.signalCode === null) server.kill();
    await exited;
  }
  const request = (path: string, options: RequestInit = {}) => fetch(origin + path, { headers, ...options });
  const save = (path: string, body: unknown, method = 'POST') =>
    request(path, { method, body: JSON.stringify(body) });
  try {
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null || server.signalCode !== null) break;
      const response = await fetch(origin + '/prihlaseni', {
        redirect: 'manual',
        signal: AbortSignal.timeout(1500),
      }).catch(() => null);
      if (response?.status === 200) {
        await response.body?.cancel();
        return {
          origin,
          secret,
          owner,
          bearer,
          headers,
          cookie,
          request,
          save,
          stop,
          logs: () => logs,
          session: { name: salt, value: headers.cookie.slice(salt.length + 1), url: origin },
        };
      }
      await delay(150);
    }
    throw new Error('Test server failed to start: ' + logs);
  } catch (error) {
    await stop();
    throw error;
  }
}
