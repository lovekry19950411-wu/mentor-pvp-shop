import { signRequest } from '@worldcoin/idkit/signing';
import { NextResponse } from 'next/server';
import { RP_ID } from '@/lib/config';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  const signingKey = process.env.RP_SIGNING_KEY;
  if (!signingKey) return NextResponse.json({ error: 'RP_SIGNING_KEY not configured' }, { status: 500 });
  const { action } = await req.json();
  const sig = signRequest({ action, signingKeyHex: signingKey });
  return NextResponse.json({ rp_id: RP_ID, sig: sig.sig, nonce: sig.nonce, created_at: Number(sig.createdAt), expires_at: Number(sig.expiresAt) });
}
