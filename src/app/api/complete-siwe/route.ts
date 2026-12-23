import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySiweMessage } from '@worldcoin/minikit-js/siwe';
import { setWalletCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  const { payload, nonce } = await req.json().catch(() => ({}));
  const jar = await cookies();
  const expected = jar.get('siwe')?.value;
  if (!payload || !nonce || !expected || nonce !== expected) {
    return NextResponse.json({ isValid: false, error: 'nonce mismatch' }, { status: 400 });
  }
  let result;
  try { result = await verifySiweMessage(payload, nonce); }
  catch (e) { return NextResponse.json({ isValid: false, error: e instanceof Error ? e.message : 'verify failed' }, { status: 400 }); }
  const address = result?.siweMessageData?.address || payload.address;
  if (!result?.isValid || !address) return NextResponse.json({ isValid: false, error: 'invalid signature' }, { status: 400 });
  jar.delete('siwe');
  await setWalletCookie(address);
  try { const { getDb, ensureSchema, upsertUser } = await import('@/lib/db'); const db = await getDb(); if (db) { await ensureSchema(db); await upsertUser(db, address); } } catch {}
  return NextResponse.json({ isValid: true, address: address.toLowerCase() });
}
