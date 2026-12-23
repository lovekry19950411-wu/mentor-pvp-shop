import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface D1Result<T = unknown> { results?: T[]; success: boolean }
export interface D1Prepared {
  bind(...values: unknown[]): D1Prepared;
  run(): Promise<D1Result>;
  all<T = unknown>(): Promise<D1Result<T>>;
  first<T = unknown>(): Promise<T | null>;
}
export interface D1Database {
  prepare(sql: string): D1Prepared;
  batch(statements: D1Prepared[]): Promise<D1Result[]>;
  exec(sql: string): Promise<unknown>;
}

export async function getDb(): Promise<D1Database | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return ((env as Record<string, unknown>).DB as D1Database) ?? null;
  } catch { return null; }
}

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (wallet_address TEXT PRIMARY KEY, username TEXT, world_id_nullifier TEXT UNIQUE, verified_at INTEGER, created_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, wallet_address TEXT NOT NULL, mode TEXT NOT NULL, opponent TEXT, result TEXT, score INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, wallet_address TEXT NOT NULL, game TEXT NOT NULL, score INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rewards (id TEXT PRIMARY KEY, wallet_address TEXT NOT NULL, amount TEXT NOT NULL, token TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', tx_id TEXT, created_at INTEGER NOT NULL, claimed_at INTEGER);
CREATE TABLE IF NOT EXISTS payments (reference TEXT PRIMARY KEY, wallet_address TEXT, token TEXT, amount TEXT, tx_id TEXT, status TEXT NOT NULL DEFAULT 'initiated', created_at INTEGER NOT NULL, confirmed_at INTEGER);
CREATE TABLE IF NOT EXISTS verifications (nullifier TEXT PRIMARY KEY, action TEXT NOT NULL, wallet_address TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, creator TEXT NOT NULL, game TEXT NOT NULL, creator_score INTEGER NOT NULL, opponent TEXT, opponent_score INTEGER, status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_scores_wallet ON scores(wallet_address, created_at);
CREATE INDEX IF NOT EXISTS idx_matches_wallet ON matches(wallet_address, created_at);
CREATE INDEX IF NOT EXISTS idx_rewards_wallet ON rewards(wallet_address, created_at);
`;

export async function ensureSchema(db: D1Database) {
  for (const stmt of SCHEMA.split(';').map(s => s.trim()).filter(Boolean)) {
    await db.prepare(stmt).run();
  }
}

export async function upsertUser(db: D1Database, wallet: string, username?: string | null) {
  const now = Date.now();
  await db.prepare(`INSERT INTO users (wallet_address, username, created_at, last_seen_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(wallet_address) DO UPDATE SET username=COALESCE(excluded.username, users.username), last_seen_at=excluded.last_seen_at`)
    .bind(wallet.toLowerCase(), username ?? null, now, now).run();
}
