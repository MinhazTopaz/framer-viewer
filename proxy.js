import { NextResponse } from 'next/server';

const REALM = 'Framer Viewer Admin';

function unauthorized() {
  return new NextResponse('Unauthorized', {
    status: 401,
    headers: { 'WWW-Authenticate': `Basic realm="${REALM}"` },
  });
}

export function proxy(request) {
  const password = process.env.ADMIN_PASSWORD;

  // No password configured → open access (useful for local dev without .env.local)
  if (!password) {
    return NextResponse.next();
  }

  const auth = request.headers.get('authorization') ?? '';
  if (!auth.startsWith('Basic ')) {
    return unauthorized();
  }

  let decoded;
  try {
    decoded = atob(auth.slice(6));
  } catch {
    return unauthorized();
  }

  // Format is "username:password" — we only enforce the password part
  const colonIndex = decoded.indexOf(':');
  const supplied = colonIndex >= 0 ? decoded.slice(colonIndex + 1) : decoded;

  // Constant-time comparison to resist timing attacks
  const a = new TextEncoder().encode(supplied.padEnd(password.length));
  const b = new TextEncoder().encode(password.padEnd(supplied.length));
  let diff = a.length !== b.length ? 1 : 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    diff |= a[i] ^ b[i];
  }

  if (diff !== 0) {
    return unauthorized();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin'],
};
