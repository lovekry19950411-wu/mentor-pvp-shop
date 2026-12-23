import { ensureSchema, getDb } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  const db = await getDb();
  let database = false;
  if (db) { try { await ensureSchema(db); database = true; } catch { database = false; } }
  return NextResponse.json({
    ok: true,
    app: 'mentor-shop-miniapp',
    database,
    walletAuth: true,
    worldId: Boolean(process.env.RP_ID),
    rpSigningKeyConfigured: Boolean(process.env.RP_SIGNING_KEY),
    paymentVerificationConfigured: Boolean(process.env.DEV_PORTAL_API_KEY),
    version: 'v2026-12-23-fix6-official-template', authMode: 'official-cookie-siwe',
    verifyAction: 'mentor-shop-verify',
    payReceiver: process.env.NEXT_PUBLIC_PAY_RECEIVER ?? null,
    wldAmountConfigured: Boolean(process.env.NEXT_PUBLIC_PRO_WLD_AMOUNT),
    payReceiverConfigured: Boolean(process.env.NEXT_PUBLIC_PAY_RECEIVER && !/^0x0+$/.test(process.env.NEXT_PUBLIC_PAY_RECEIVER)),
  });
}
