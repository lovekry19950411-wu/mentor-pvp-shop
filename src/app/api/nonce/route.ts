import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
export async function GET() {
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const jar = await cookies();
  jar.set('siwe', nonce, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 300 });
  return NextResponse.json({ nonce });
}
