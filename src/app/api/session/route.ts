import { NextResponse } from 'next/server';
import { sessionWallet } from '@/lib/session';
export async function GET() {
  const wallet = await sessionWallet();
  return NextResponse.json({ wallet, authenticated: Boolean(wallet) });
}
