'use client';
import { APP_ID } from '@/lib/config';
import { IDKit, orbLegacy, type RpContext } from '@worldcoin/idkit';
import { Button, LiveFeedback } from '@worldcoin/mini-apps-ui-kit-react';
import { useState } from 'react';
import { useEffect } from 'react';

/**
 * This component is an example of how to use World ID verification via IDKit.
 * Verification now goes through IDKit end-to-end (both native World App and web).
 * It's critical you verify the proof on the server side.
 * Read More: https://docs.world.org/mini-apps/commands/verify#verifying-the-proof
 */
export const Verify = ({ action }: { action: string }) => {
  const [wallet, setWallet] = useState(''); const status = wallet ? 'authenticated' : 'unauthenticated';
  useEffect(()=>{ fetch('/api/session').then(r=>r.json()).then(d=>{ if(d.wallet) setWallet(d.wallet); }).catch(()=>{}); const h=(e:Event)=>setWallet((e as CustomEvent).detail||''); window.addEventListener('mentor-login',h); return ()=>window.removeEventListener('mentor-login',h); },[]);
  const [err, setErr] = useState('');
  const [buttonState, setButtonState] = useState<
    'pending' | 'success' | 'failed' | undefined
  >(undefined);

  const onClickVerify = async () => {
    if (!wallet) { setErr('先完成步驟1錢包登入，再做真人驗證'); return; }
    setErr(''); setButtonState('pending');
    try {
      // Fetch RP signature from your backend
      const rpRes = await fetch('/api/rp-signature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });

      if (!rpRes.ok) {
        const d = await rpRes.json().catch(()=>({})); throw new Error(d.error==='RP_SIGNING_KEY not configured' ? '真人驗證簽名金鑰尚未綁定（RP_SIGNING_KEY），請先在 Cloudflare 填入' : '取得驗證簽名失敗');
      }

      const rpSig = await rpRes.json();
      const rpContext: RpContext = {
        rp_id: rpSig.rp_id,
        nonce: rpSig.nonce,
        created_at: rpSig.created_at,
        expires_at: rpSig.expires_at,
        signature: rpSig.sig,
      };

      // Use IDKit request API
      const request = await IDKit.request({
        app_id: APP_ID as `app_${string}`,
        action,
        rp_context: rpContext,
        allow_legacy_proofs: true,
      }).preset(orbLegacy({ signal: wallet }));

      const completion = await request.pollUntilCompletion();

      if (!completion.success) {
        setButtonState('failed');
        setTimeout(() => setButtonState(undefined), 2000);
        return;
      }

      // Verify the proof on the server
      const response = await fetch('/api/verify-proof', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rp_id: rpSig.rp_id,
          idkitResponse: completion.result,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setButtonState('success');
      } else {
        setErr('後端驗證未通過'+(data.code?('：'+data.code):(data.detail?('：'+String(data.detail).slice(0,160)):''))+'，請截圖給我');
        setButtonState('failed');
        setTimeout(() => setButtonState(undefined), 2000);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : '驗證失敗，請重試');
      setButtonState('failed');
      setTimeout(() => setButtonState(undefined), 2000);
    }
  };

  return (
    <div className="grid w-full gap-4">
      <p className="text-lg font-semibold">Verify</p>
      <LiveFeedback
        label={{
          failed: 'Failed to verify',
          pending: 'Verifying',
          success: 'Verified',
        }}
        state={buttonState}
        className="w-full"
      >
        <Button
          onClick={onClickVerify}
          disabled={buttonState === 'pending' || status !== 'authenticated'}
          size="lg"
          variant="primary"
          className="w-full"
        >
          {status==='authenticated' ? '真人驗證 Verify with World ID' : '先登入才能驗證'}
        </Button>
      </LiveFeedback>
      {err && <p style={{color:'#f87171',fontSize:13}}>{err}</p>}
    </div>
  );
};
