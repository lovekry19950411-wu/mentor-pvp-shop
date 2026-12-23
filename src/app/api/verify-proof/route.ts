import type { IDKitResult } from '@worldcoin/idkit';
import { sessionWallet } from '@/lib/session';
import { RP_ID } from '@/lib/config';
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

  const response = await fetch(
    `https://developer.world.org/api/v4/verify/${encodeURIComponent(expectedRpId)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(idkitResponse),
    },
  );

  if (!response.ok) {
    const detail = await response.text();
    if (/already.*verif|nullifier.*already/i.test(detail)) return NextResponse.json({ success: true, alreadyVerified: true });
    return NextResponse.json(
      { error: 'Verification failed', detail },
      { status: 400 },
    );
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
