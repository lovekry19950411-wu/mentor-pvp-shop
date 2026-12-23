import { MiniKit } from '@worldcoin/minikit-js';

// Official template login: GET /api/nonce -> MiniKit.walletAuth -> POST /api/complete-siwe.
// No NextAuth credentials authorize (that was the Configuration error path).
export const walletAuth = async (): Promise<string> => {
  const nonceRes = await fetch('/api/nonce');
  if (!nonceRes.ok) throw new Error('nonce failed');
  const { nonce } = await nonceRes.json();
  const result = await MiniKit.walletAuth({
    nonce,
    expirationTime: new Date(Date.now() + 60 * 60 * 1000),
    statement: 'Sign in to Mentor PvP Shop',
  });
  if ((result as { executedWith?: string }).executedWith === 'fallback') throw new Error('Not in World App');
  const data = result.data as unknown as { status?: string; error_code?: string; address?: string; message?: string; signature?: string };
  if (!data?.address || !data?.signature) throw new Error(`walletAuth ${data?.status ?? 'no-data'} ${data?.error_code ?? ''}`.trim());
  const res = await fetch('/api/complete-siwe', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload: { status: 'success', address: data.address, message: data.message, signature: data.signature }, nonce }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.isValid) throw new Error(out.error || 'Wallet login failed');
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('mentor-login', { detail: out.address }));
  return out.address as string;
};
