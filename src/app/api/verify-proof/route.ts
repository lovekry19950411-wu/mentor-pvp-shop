import type { IDKitResult } from '@worldcoin/idkit';
import { sessionWallet } from '@/lib/session';
import { APP_ID, RP_ID } from '@/lib/config';
import { ensureSchema, getDb } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Forwards the IDKit result as-is to the Developer Portal v4 verify API.
 * @see https://docs.world.org/world-id/idkit/integrate#step-5-verify-the-proof-in-your-backend
 */
export async function POST(req: NextRequest) {
  const expectedRpId = RP_ID;
  if (!expectedRpId) {
    return NextResponse.json(
      { error: 'RP_ID not configured' },
      { status: 500 },
    );
  }

  const { rp_id, idkitResponse } = (await req.json()) as {
    rp_id?: string;
    idkitResponse?: IDKitResult;
  };

  if (rp_id !== expectedRpId) {
    return NextResponse.json({ error: 'Invalid rp_id' }, { status: 400 });
  }

  if (!idkitResponse) {
    return NextResponse.json(
      { error: 'idkitResponse is required' },
      { status: 400 },
    );
  }

  // Primary: rp_id. Fallback: app_id (officially accepted for backward
  // compatibility) in case the RP registration/action binding differs.
  let detail = '';
  let verified = false;
  for (const id of [expectedRpId, APP_ID]) {
    try {
      const response = await fetch(
        `https://developer.world.org/api/v4/verify/${encodeURIComponent(id)}`,
        { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'mentor-pvp-shop/1.0 (+https://mentor-shop-miniapp.lovekry19950411.workers.dev)' }, body: JSON.stringify(idkitResponse) },
      );
      detail = await response.text();
      console.log('verify-proof', id, response.status, detail.slice(0, 500));
      if (response.ok) { verified = true; break; }
      // Same human already verified this action: that is a pass, not a failure.
      if (/already| max_verifications|max.*verif|nullifier/i.test(detail) && /already|max/i.test(detail)) {
        return NextResponse.json({ success: true, alreadyVerified: true });
      }
    } catch (e) { detail = e instanceof Error ? e.message : String(e); }
  }
  if (!verified) {
    let code = '';
    try { const j = JSON.parse(detail); code = j.code || j.error || j.detail || ''; } catch {}
    return NextResponse.json({ error: 'Verification failed', code: String(code).slice(0,200), detail: detail.slice(0,500) }, { status: 400 });
  }

  try {
    const db = await getDb();
    const raw = JSON.stringify(idkitResponse);
    const m = raw.match(/0x[0-9a-fA-F]{64}/);
    if (db && m) {
      await ensureSchema(db);
      const wallet = await sessionWallet();
      await db.prepare(`INSERT OR IGNORE INTO verifications (nullifier, action, wallet_address, created_at) VALUES (?,?,?,?)`)
        .bind(m[0].toLowerCase(), 'mentor-shop-verify', wallet, Date.now()).run();
      if (wallet) await db.prepare(`UPDATE users SET world_id_nullifier=?, verified_at=? WHERE wallet_address=?`)
        .bind(m[0].toLowerCase(), Date.now(), wallet).run();
    }
  } catch {}
  return NextResponse.json({ success: true });
}
