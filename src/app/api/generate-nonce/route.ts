import { ensureSchema, getDb } from '@/lib/db';
import { sessionWallet } from '@/lib/session';
import { NextRequest, NextResponse } from 'next/server';

// Backend-generated payment reference (official pay flow step 1).
export async function POST(req: NextRequest) {
  const wallet = await sessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Login required before payment' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const token = ['USDC','WLD'].includes(body.token) ? body.token : 'USDC';
  const amount = String(body.amount ?? (token === 'USDC' ? '1' : ''));
  const id = crypto.randomUUID().replace(/-/g, '');
  try {
    const db = await getDb();
    if (db) { await ensureSchema(db);
      await db.prepare(`INSERT INTO payments (reference, wallet_address, token, amount, status, created_at) VALUES (?,?,?,?, 'initiated', ?)`)
        .bind(id, wallet, token, amount, Date.now()).run(); }
  } catch {}
  return NextResponse.json({ id, reference: id });
}
