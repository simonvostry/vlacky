import { authorizeApiRequest } from '@/lib/auth-guards';
import { deploymentTime } from '@/lib/deployment';

let readyAt: string | null = null;
export async function GET() {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  const host = process.env.VERCEL_URL;
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (host && sha && process.env.VERCEL_ENV === 'production') {
    readyAt ??= await deploymentTime(sha, host);
  }
  return Response.json({ host, readyAt }, { headers: { 'Cache-Control': 'private, no-store' } });
}
