import crypto from 'crypto';
import { cookies } from 'next/headers';

// Official template shape: wallet_address cookie session (no NextAuth).
// Value is HMAC-signed when a secret is bound, so the cookie cannot be forged.
const COOKIE = 'wallet_address';
function secret() { return process.env.HMAC_SECRET_KEY || process.env.AUTH_SECRET || ''; }
function sign(address: string) {
  const s = secret();
  if (!s) return address;
  const mac = crypto.createHmac('sha256', s).update(address.toLowerCase()).digest('hex');
  return `${address.toLowerCase()}.${mac}`;
}
export async function setWalletCookie(address: string) {
  const jar = await cookies();
  jar.set(COOKIE, sign(address), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60*60*24*7 });
}
export async function sessionWallet(): Promise<string | null> {
  try {
    const jar = await cookies();
    const raw = jar.get(COOKIE)?.value;
    if (!raw) return null;
    const [address, mac] = raw.split('.');
    if (!/^0x[0-9a-fA-F]{40}$/.test(address || '')) return null;
    const s = secret();
    if (s) {
      if (!mac) return null;
      const expected = crypto.createHmac('sha256', s).update(address.toLowerCase()).digest('hex');
      if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
    }
    return address.toLowerCase();
  } catch { return null; }
}
