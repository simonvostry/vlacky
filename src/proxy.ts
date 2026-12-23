import { auth } from '@/auth';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';

import { isCurrentImage } from '@/lib/image-url';

const lifetime = 7 * 24 * 60 * 60;
const renewed = 'vlacky-session-renewed';

// auth() always runs the allowlist and redirect checks before this handler.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- select the middleware overload, not the route handler
const guarded = auth((request, _event: NextFetchEvent) => {
  const response = NextResponse.next();
  if (request.auth && request.nextUrl.pathname.startsWith('/img/')) {
    const { pathname, searchParams } = request.nextUrl;
    const age = isCurrentImage(pathname, searchParams.get('v')) ? lifetime : 0;
    response.headers.set('Cache-Control', `private, max-age=${age}`);
    response.headers.set('Vary', 'Cookie');
  }
  return response;
});

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const response = await guarded(request, event);
  if (!response) return response;

  // Auth.js reissues the encrypted session on each request. Keep Cookie stable
  // between renewals so Vary still protects signed-out browsers and cache hits work.
  const cookies = response.headers.getSetCookie();
  const renewals = cookies.filter((c) => /^(?:__Secure-)?authjs\.session-token(?:\.\d+)?=[^;]/.test(c));
  if (renewals.length && request.cookies.get(renewed)?.value === '1') {
    // Preserve CSRF, callback and cookie deletion headers, including invalid session cleanup.
    response.headers.delete('set-cookie');
    for (const cookie of cookies) {
      if (!renewals.includes(cookie)) response.headers.append('set-cookie', cookie);
    }
  } else if (renewals.length) {
    response.headers.append(
      'set-cookie',
      `${renewed}=1; Path=/; Max-Age=${lifetime}; HttpOnly; SameSite=Lax${request.nextUrl.protocol === 'https:' ? '; Secure' : ''}`,
    );
  }
  return response;
}

export const config = {
  // Auth endpoints, framework assets and these exact app icons load before sign-in.
  // Vehicle images and all application/API paths remain protected.
  matcher: [
    '/((?!api/auth/|_next/static/|_next/webpack-hmr|favicon[.]ico$|icon[.]png$|apple-icon[.]png$).*)',
  ],
};
