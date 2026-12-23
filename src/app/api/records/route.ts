import { sessionWallet } from '@/lib/session';
import { ensureSchema, getDb, upsertUser } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';


const mem: {wallet:string;game:string;score:number;created_at:number}[] = (globalThis as unknown as {__memScores?:typeof mem}).__memScores ??= [];
export async function GET() {
  const db = await getDb();
  if (!db) {
    const wallet = await sessionWallet();
    const agg = new Map<string,{wallet_address:string;best:number;total:number;games:number}>();
    for (const r of mem) { const a=agg.get(r.wallet)??{wallet_address:r.wallet,best:0,total:0,games:0}; a.best=Math.max(a.best,r.score); a.total+=r.score; a.games++; agg.set(r.wallet,a); }
    return NextResponse.json({ configured:false, ephemeral:true, leaderboard:[...agg.values()].sort((a,b)=>b.total-a.total),
      mine: wallet?{wallet,scores:mem.filter(r=>r.wallet===wallet),matches:[],rewards:[]}:null });
  }
  await ensureSchema(db);
  const wallet = await sessionWallet();
  const leaderboard = await db.prepare(
    `SELECT wallet_address, MAX(score) AS best, SUM(score) AS total, COUNT(*) AS games FROM scores GROUP BY wallet_address ORDER BY total DESC LIMIT 50`,
  ).all();
  let mine = null;
  if (wallet) {
    const [scores, matches, rewards] = await Promise.all([
      db.prepare(`SELECT game, score, created_at FROM scores WHERE wallet_address=? ORDER BY created_at DESC LIMIT 50`).bind(wallet).all(),
      db.prepare(`SELECT id, mode, opponent, result, score, created_at FROM matches WHERE wallet_address=? ORDER BY created_at DESC LIMIT 50`).bind(wallet).all(),
      db.prepare(`SELECT id, amount, token, status, tx_id, created_at, claimed_at FROM rewards WHERE wallet_address=? ORDER BY created_at DESC LIMIT 50`).bind(wallet).all(),
    ]);
    mine = { wallet, scores: scores.results ?? [], matches: matches.results ?? [], rewards: rewards.results ?? [] };
  }
  return NextResponse.json({ configured: true, leaderboard: leaderboard.results ?? [], mine });
}

export async function POST(req: NextRequest) {
  const db = await getDb();
  if (!db) {
    const wallet = await sessionWallet();
    if (!wallet) return NextResponse.json({ error: 'Wallet login required' }, { status: 401 });
    const body = (await req.json().catch(() => ({}))) as {game?:string;mode?:string;score?:number};
    mem.push({wallet, game:String(body.game||body.mode||'mentor').slice(0,40), score:Math.max(0,Math.floor(Number(body.score)||0)), created_at:Date.now()});
    return NextResponse.json({ success:true, ephemeral:true });
  }
  const wallet = await sessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Wallet login required' }, { status: 401 });
  await ensureSchema(db);
  await upsertUser(db, wallet);
  const body = (await req.json().catch(() => ({}))) as {
    kind?: string; game?: string; score?: number; mode?: string; opponent?: string; result?: string;
  };
  const score = Math.max(0, Math.min(1000000, Math.floor(Number(body.score) || 0)));
  const now = Date.now();
  if (body.kind === 'match') {
    const id = crypto.randomUUID();
    await db.prepare(`INSERT INTO matches (id, wallet_address, mode, opponent, result, score, created_at) VALUES (?,?,?,?,?,?,?)`)
      .bind(id, wallet, String(body.mode || 'pvp').slice(0, 40), body.opponent ? String(body.opponent).slice(0, 80) : null,
        body.result ? String(body.result).slice(0, 20) : null, score, now).run();
    await db.prepare(`INSERT INTO scores (wallet_address, game, score, created_at) VALUES (?,?,?,?)`)
      .bind(wallet, String(body.mode || 'pvp').slice(0, 40), score, now).run();
    return NextResponse.json({ success: true, id });
  }
  await db.prepare(`INSERT INTO scores (wallet_address, game, score, created_at) VALUES (?,?,?,?)`)
    .bind(wallet, String(body.game || 'mentor').slice(0, 40), score, now).run();
  return NextResponse.json({ success: true });
}
