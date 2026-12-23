import { sessionWallet } from '@/lib/session';
import { ensureSchema, getDb, upsertUser } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

const code = () => Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');

export async function GET(req: NextRequest) {
  const db = await getDb(); if (!db) return NextResponse.json({ error: 'db not configured' }, { status: 503 });
  await ensureSchema(db);
  const id = (req.nextUrl.searchParams.get('code') || '').toUpperCase().slice(0, 12);
  const row = await db.prepare(`SELECT id, creator, game, creator_score, opponent, opponent_score, status, created_at FROM challenges WHERE id=?`).bind(id).first();
  if (!row) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ challenge: row });
}

export async function POST(req: NextRequest) {
  const db = await getDb(); if (!db) return NextResponse.json({ error: 'db not configured' }, { status: 503 });
  const wallet = await sessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Wallet login required' }, { status: 401 });
  await ensureSchema(db); await upsertUser(db, wallet);
  const body = (await req.json().catch(() => ({}))) as { action?: string; code?: string; game?: string; score?: number };
  const score = Math.max(0, Math.min(1000000, Math.floor(Number(body.score) || 0)));
  const now = Date.now();
  if (body.action === 'accept') {
    const id = String(body.code || '').toUpperCase().slice(0, 12);
    const row = await db.prepare(`SELECT * FROM challenges WHERE id=?`).bind(id).first<{creator:string;game:string;creator_score:number;status:string}>();
    if (!row) return NextResponse.json({ error: 'not found' }, { status: 404 });
    if (row.status !== 'open') return NextResponse.json({ error: 'already played' }, { status: 409 });
    if (row.creator.toLowerCase() === wallet.toLowerCase()) return NextResponse.json({ error: 'cannot play own challenge' }, { status: 400 });
    const win = score > row.creator_score;
    await db.prepare(`UPDATE challenges SET opponent=?, opponent_score=?, status='done' WHERE id=?`).bind(wallet, score, id).run();
    await db.prepare(`INSERT INTO matches (id, wallet_address, mode, opponent, result, score, created_at) VALUES (?,?,?,?,?,?,?)`)
      .bind(crypto.randomUUID(), wallet, 'challenge', row.creator, win ? 'win' : 'lose', score, now).run();
    await db.prepare(`INSERT INTO scores (wallet_address, game, score, created_at) VALUES (?,?,?,?)`).bind(wallet, row.game, score, now).run();
    return NextResponse.json({ success: true, win, creatorScore: row.creator_score, yourScore: score });
  }
  const id = code();
  const game = String(body.game || 'reaction').slice(0, 40);
  await db.prepare(`INSERT INTO challenges (id, creator, game, creator_score, status, created_at) VALUES (?,?,?,?, 'open', ?)`)
    .bind(id, wallet, game, score, now).run();
  await db.prepare(`INSERT INTO scores (wallet_address, game, score, created_at) VALUES (?,?,?,?)`).bind(wallet, game, score, now).run();
  return NextResponse.json({ success: true, code: id });
}
