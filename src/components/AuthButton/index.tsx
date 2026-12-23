'use client';
import { walletAuth } from '@/auth/wallet';
import { Button, LiveFeedback } from '@worldcoin/mini-apps-ui-kit-react';
import { useMiniKit } from '@worldcoin/minikit-js/minikit-provider';
import { useCallback, useEffect, useState } from 'react';
import { ensureMiniKit } from '@/lib/minikit';
import { APP_ID } from '@/lib/config';

// Manual login only. Auto-auth on load raced the IDKit verification flow:
// both native sheets competed and login appeared to fail after verifying.
export const AuthButton = () => {
  const [isPending, setIsPending] = useState(false);
  const [failed, setFailed] = useState(false); const [err,setErr]=useState('');
  const { isInstalled: providerInstalled } = useMiniKit();
  const [detected, setDetected] = useState(false);
  const [wallet, setWallet] = useState(''); const status = wallet ? 'authenticated' : 'unauthenticated';
  useEffect(()=>{ fetch('/api/session').then(r=>r.json()).then(d=>{ if(d.wallet) setWallet(d.wallet); }).catch(()=>{}); const h=(e:Event)=>setWallet((e as CustomEvent).detail||''); window.addEventListener('mentor-login',h); return ()=>window.removeEventListener('mentor-login',h); },[]);
  const isInstalled = Boolean(providerInstalled) || detected;
  useEffect(() => { let live = true; ensureMiniKit().then(async (ok) => { if (!live) return; setDetected(ok); if (ok && status==='unauthenticated' && !sessionStorage.getItem('mentor-auto-login')) { sessionStorage.setItem('mentor-auto-login','1'); setIsPending(true); try { setWallet(await walletAuth()); } catch(e){ setFailed(true); setErr(e instanceof Error?e.message:String(e)); } finally { setIsPending(false); } } }); return () => { live = false; }; }, [status]);

  const onClick = useCallback(async () => {
    if (isPending) return;
    if (!(await ensureMiniKit())) { setFailed(true); return; }
    setDetected(true);
    setIsPending(true); setFailed(false);
    try { setWallet(await walletAuth()); }
    catch (e) { setFailed(true); setErr(e instanceof Error ? e.message : String(e)); }
    finally { setIsPending(false); }
  }, [isInstalled, isPending]);

  if (status === 'authenticated' && wallet) {
    return <p style={{color:'#22c55e',fontSize:14}}>已登入 ✓ {wallet.slice(0,6)}…{wallet.slice(-4)}，接著做步驟2真人驗證。</p>;
  }
  return (
    <div>
      <LiveFeedback label={{failed:'登入失敗，請重試',pending:'登入中',success:'已登入'}} state={isPending?'pending':failed?'failed':undefined}>
        <Button onClick={onClick} disabled={isPending} size="lg" variant="primary">
          {isInstalled ? '用錢包登入' : '用錢包登入（偵測中…點我重試）'}
        </Button>
      </LiveFeedback>
      {!isInstalled && <p style={{marginTop:10}}><a href={`https://world.org/mini-app?app_id=${APP_ID}`} style={{display:'inline-block',background:'#fff',color:'#000',padding:'12px 20px',borderRadius:12,fontWeight:700}}>在 World App 開啟導師店 →</a></p>}
      {failed && <p style={{color:'#f87171',fontSize:13}}>登入失敗：{err || '請確認在 World App 內開啟'}，再點一次。</p>}
    </div>
  );
};
