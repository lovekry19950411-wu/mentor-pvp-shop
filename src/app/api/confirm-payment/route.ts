import { ensureSchema, getDb } from '@/lib/db';
import { sessionWallet } from '@/lib/session';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Backend payment verification. Never trust the client payload alone:
 * look the transaction up with the Developer Portal API and check the
 * reference, receiver and status before granting Pro tool features.
 * Docs: https://docs.world.org/mini-apps/commands/pay
 */
export async function POST(req: NextRequest) {
  const wallet = await sessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  try { const b = await req.clone().json().catch(()=>({})); const db = await getDb();
    if (db && b.reference) { await ensureSchema(db);
      const row = await db.prepare(`SELECT wallet_address, status FROM payments WHERE reference=?`).bind(b.reference).first() as {wallet_address?:string;status?:string}|null;
      if (row?.status === 'confirmed') return NextResponse.json({ success: true, status: 'confirmed', idempotent: true });
      if (row?.wallet_address && row.wallet_address.toLowerCase() !== wallet) return NextResponse.json({ error: 'Reference owner mismatch' }, { status: 400 });
    } } catch {}
  const apiKey = process.env.DEV_PORTAL_API_KEY;
  const appId = process.env.NEXT_PUBLIC_APP_ID;
  const receiver = process.env.NEXT_PUBLIC_PAY_RECEIVER;
  if (!apiKey || !appId) {
    try { const b = await req.clone().json().catch(()=>({})); const db = await getDb(); if (db && b.reference) { await ensureSchema(db);
      await db.prepare(`INSERT INTO payments (reference, tx_id, status, created_at) VALUES (?,?, 'pending_verification', ?)
        ON CONFLICT(reference) DO UPDATE SET tx_id=excluded.tx_id, status='pending_verification'`)
        .bind(b.reference, b.payload?.transactionId ?? null, Date.now()).run(); } } catch {}
    return NextResponse.json({ success: false, pending: true, error: 'DEV_PORTAL_API_KEY not configured; payment recorded as pending verification' });
  }
  const { payload, reference } = (await req.json()) as {
    payload?: { transactionId?: string; reference?: string };
    reference?: string;
  };
  const txId = payload?.transactionId;
  if (!txId || !reference || payload?.reference !== reference) {
    return NextResponse.json({ error: 'Invalid payment payload' }, { status: 400 });
  }
  const res = await fetch(
    `https://developer.world.org/api/v2/minikit/transaction/${encodeURIComponent(txId)}?app_id=${encodeURIComponent(appId)}&type=payment`,
    { headers: { Authorization: `Bearer ${apiKey}`, accept: 'application/json', 'user-agent': 'mentor-pvp-shop/1.0 (+https://mentor-shop-miniapp.lovekry19950411.workers.dev)' } },
  );
  if (!res.ok) {
    return NextResponse.json({ error: 'Transaction lookup failed' }, { status: 400 });
  }
  const tx = (await res.json()) as {
    reference?: string;
    status?: string;
    to?: string;
    transaction_status?: string;
  };
  const status = tx.status ?? tx.transaction_status;
  if (tx.reference !== reference) {
    return NextResponse.json({ error: 'Reference mismatch' }, { status: 400 });
  }
  if (receiver && tx.to && tx.to.toLowerCase() !== receiver.toLowerCase()) {
    return NextResponse.json({ error: 'Receiver mismatch' }, { status: 400 });
  }
  if (status && !['mined', 'success', 'confirmed'].includes(status.toLowerCase())) {
    return NextResponse.json({ success: false, status });
  }
  try { const db = await getDb(); if (db) { await ensureSchema(db);
    await db.prepare(`INSERT INTO payments (reference, tx_id, status, created_at, confirmed_at) VALUES (?,?, 'confirmed', ?, ?)
      ON CONFLICT(reference) DO UPDATE SET tx_id=excluded.tx_id, status='confirmed', confirmed_at=excluded.confirmed_at`)
      .bind(reference, txId, Date.now(), Date.now()).run(); } } catch {}
  return NextResponse.json({ success: true, status: status ?? 'verified' });
}
