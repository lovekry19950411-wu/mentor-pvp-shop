'use client';
import { PAY_RECEIVER } from '@/lib/config';
import { AuthButton } from '@/components/AuthButton';
import { Verify } from '@/components/Verify';
import { MiniKit } from '@worldcoin/minikit-js';
import { Tokens, tokenToDecimals } from '@worldcoin/minikit-js/commands';
import { useEffect, useRef, useState } from 'react';
import { ensureMiniKit } from '@/lib/minikit';

type Tab = 'shop' | 'play' | 'pvp' | 'rank' | 'pay';
const mentorLines = [
  '阿導：先深呼吸，反應關看準變色再點，太早點會扣分。',
  '阿導：記憶關我給你口訣——先記位置，再記圖案。',
  '阿導：寶箱我先幫你排除一個空的，剩下靠你判斷。',
];

export default function AppShell() {
  const [tab, setTab] = useState<Tab>('shop');
  const [inWorld, setInWorld] = useState(false);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const [msg, setMsg] = useState(mentorLines[0]);
  const [state, setState] = useState<'idle'|'wait'|'go'|'done'>('idle');
  const [reaction, setReaction] = useState<number|null>(null);
  const [board, setBoard] = useState<{wallet_address:string;total:number;games:number}[]>([]);
  const [mine, setMine] = useState<{scores:unknown[];matches:unknown[];rewards:unknown[]}|null>(null);
  const [toast, setToast] = useState(''); const [wldInfo,setWldInfo]=useState<{wldAmount:number;wldUsd:number}|null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>|null>(null); const start = useRef(0);

  useEffect(() => { ensureMiniKit().then(setInWorld); loadRecords(); fetch('/api/wld-price').then(r=>r.json()).then(d=>{if(d.wldAmount)setWldInfo(d);}).catch(()=>{}); }, []);
  const haptic = () => { if (MiniKit.isInstalled()) MiniKit.sendHapticFeedback({hapticsType:'impact',style:'light'}).catch(()=>{}); };
  async function loadRecords() {
    try { const r = await fetch('/api/records'); const d = await r.json(); setBoard(d.leaderboard||[]); setMine(d.mine||null); } catch {}
  }
  async function save(kind:string, s:number, extra:Record<string,unknown>={}) {
    try {
      const r = await fetch('/api/records', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,score:s,...extra})});
      if (r.status===401) setToast('先用錢包登入，成績才會記錄');
      else if (r.ok) { setToast('成績已記錄 ✓'); loadRecords(); }
    } catch { setToast('記錄失敗，稍後再試'); }
    setTimeout(()=>setToast(''),3000);
  }
  function startReaction() {
    setState('wait'); setReaction(null); setMsg(mentorLines[0]);
    timer.current = setTimeout(()=>{ setState('go'); start.current=Date.now(); }, 800+Math.random()*2200);
  }
  function tapReaction() {
    haptic();
    if (state==='wait') { if(timer.current) clearTimeout(timer.current); setState('idle'); setMsg('阿導：太早了！等變綠再點，再來一次。'); return; }
    if (state!=='go') return;
    const ms = Date.now()-start.current; setReaction(ms); setState('done');
    const s = Math.max(10, 500-Math.floor(ms/2)); setScore(v=>v+s); setRound(v=>v+1);
    setMsg(`阿導：${ms}ms，+${s} 分！${ms<300?'這反應可以打 PvP 了。':'再練一次會更快。'}`);
    save('score', s, {game:'reaction'});
  }
  async function pvp() {
    haptic();
    const you = 200+Math.floor(Math.random()*500);
    const opp = 200+Math.floor(Math.random()*500);
    const win = you>=opp;
    setScore(v=>v+you); setRound(v=>v+1);
    setMsg(`阿導教練：你 ${you} 分 vs 對手 ${opp} 分——${win?'贏了！獎金池領獎資格已記錄。':'惜敗，我陪你復盤再戰。'}`);
    await save('match', you, {mode:'pvp-async', opponent:String(opp), result: win?'win':'lose'});
  }
  async function pay(token:'USDC'|'WLD') {
    const receiver = PAY_RECEIVER;
    if (!(await ensureMiniKit()) || !receiver || /^0x0+$/.test(receiver)) { setToast('付款需在 World App 內，且收款地址尚未設定'); setTimeout(()=>setToast(''),3500); return; }
    let wld = wldInfo?.wldAmount||0;
    if (token==='WLD' && !wld) { try{ const d=await (await fetch('/api/wld-price')).json(); wld=Number(d.wldAmount||0); if(wld)setWldInfo(d);}catch{} }
    if (token==='WLD' && !wld) { setToast('WLD 匯率取得失敗，稍後再試'); setTimeout(()=>setToast(''),3000); return; }
    try {
      const initRes = await fetch('/api/generate-nonce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,amount:token==='USDC'?1:wld})}); if(!initRes.ok){ setToast(initRes.status===401?'先完成步驟1錢包登入再付款':'付款初始化失敗'); setTimeout(()=>setToast(''),3500); return; } const {id} = await initRes.json();
      const result = await MiniKit.pay({ reference:id, to:receiver,
        tokens:[{symbol: token==='USDC'?Tokens.USDC:Tokens.WLD,
          token_amount: tokenToDecimals(token==='USDC'?1:wld, token==='USDC'?Tokens.USDC:Tokens.WLD).toString()}],
        description:'Mentor shop entry (sponsor prize pool, no return guarantee)'});
      const data = await (await fetch('/api/confirm-payment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({payload:result.data,reference:id})})).json();
      setToast(data.success?'付款已後端驗證 ✓':(data.pending?'付款已送出，後端驗證待綁定 DEV_PORTAL_API_KEY':'付款待驗證'));
    } catch { setToast('付款取消或失敗'); }
    setTimeout(()=>setToast(''),4000);
  }
  const btn=(bg='#f97316',color='#111'):React.CSSProperties=>({background:bg,color,border:'1px solid #333',borderRadius:12,padding:'14px 18px',fontWeight:700,fontSize:15,cursor:'pointer',width:'100%'});
  const card:React.CSSProperties={background:'#141414',border:'1px solid #2a2a2a',borderRadius:16,padding:16,marginBottom:12};
  return (
    <main style={{background:'#0a0a0a',color:'#eee',minHeight:'100dvh',fontFamily:'system-ui,sans-serif',padding:'16px 16px 100px',maxWidth:560,margin:'0 auto'}}>
      <h1 style={{fontSize:24,margin:'4px 0'}}>導師陪玩店 <span style={{color:'#f97316'}}>| Mentor PvP</span></h1>
      <p style={{color:'#999',fontSize:13}}>AI 導師陪你玩、教你、陪你打 PvP。獎金由贊助商預付，玩家領 80%、店家抽 20%。</p>
      {!inWorld && <p style={{color:'#f59e0b',fontSize:12,border:'1px solid #3a2a10',background:'#1a1206',borderRadius:10,padding:'8px 10px'}}>目前不在 World App 內：可先試玩；錢包登入、真人驗證、付款請在 World App 開啟。</p>}
      <div style={{...card,borderColor:'#f97316'}}><strong style={{color:'#f97316'}}>阿導</strong><p style={{lineHeight:1.7}}>{msg}</p>
      <p style={{color:'#aaa',fontSize:13}}>本局分數 {score}・已玩 {round} 局</p></div>

      {tab==='shop' && <section>
        <div style={card}><h2>🏪 店舖</h2><p style={{color:'#ccc',lineHeight:1.7}}>真人任務＋小遊戲＋PvP 對戰。World ID 一人一號防刷，導師陪玩不碰你的錢，智能合約/後端規則管獎金池。</p>
        <button style={btn()} onClick={()=>setTab('play')}>開始陪玩</button></div>
        <div style={card}><h3>步驟1 錢包登入（官方 Wallet Auth）</h3><p style={{color:'#aaa',fontSize:13}}>先登入，再做真人驗證，順序不要顛倒。</p><AuthButton/></div>
        <div style={card}><h3>步驟2 真人驗證（IDKit）</h3><Verify action="mentor-shop-verify"/></div>
      </section>}

      {tab==='play' && <section><div style={card}><h2>⚡ 反應挑戰</h2>
        <button onClick={state==='idle'||state==='done'?startReaction:tapReaction}
          style={{...btn(state==='go'?'#22c55e':state==='wait'?'#7f1d1d':'#f97316','#fff'),height:160,fontSize:20}}>
          {state==='idle'?'點我開始':state==='wait'?'等變綠…':state==='go'?'點！':`反應 ${reaction}ms・再來一局`}
        </button></div></section>}

      {tab==='pvp' && <section><div style={card}><h2>⚔️ PvP 對戰（非同步）</h2>
        <p style={{color:'#ccc',lineHeight:1.7}}>阿導當你的教練。正式版配對真人對手（World ID 防刷號），現在先用模擬對手驗證流程，對局會記錄到資料庫。</p>
        <button style={btn()} onClick={pvp}>開始對戰</button></div></section>}

      {tab==='rank' && <section><div style={card}><h2>🏆 排行榜（資料庫即時）</h2>
        {board.length===0?<p style={{color:'#aaa'}}>還沒有紀錄。登入後玩一局，第一名就是你。</p>:
          board.map((r,i)=><p key={i} style={{color:'#ddd'}}>{i+1}. {String(r.wallet_address).slice(0,6)}…{String(r.wallet_address).slice(-4)}・總分 {r.total}・{r.games} 局</p>)}
        <button style={btn('#1c1c1c','#eee')} onClick={loadRecords}>重新整理</button></div>
        {mine && <div style={card}><h3>我的紀錄</h3><p style={{color:'#aaa',fontSize:13}}>分數 {mine.scores.length} 筆・對局 {mine.matches.length} 場・領獎 {mine.rewards.length} 筆</p></div>}
      </section>}

      {tab==='pay' && <section><div style={card}><h2>💳 支付通道（MiniKit Pay）</h2>
        <p style={{color:'#ccc',lineHeight:1.7}}>入場 1 USDC，收款地址已綁定。USDC / WLD 付款，後端向 Developer Portal 驗證交易後才開通並記錄。不保管本金、不保證獲利、到期不自動扣款。</p>
        <div style={{display:'grid',gap:10}}><button style={btn()} onClick={()=>pay('USDC')}>用 USDC 付款</button>
        <button style={btn('#1c1c1c','#eee')} onClick={()=>pay('WLD')}>{wldInfo?`用 WLD 付款（約 ${wldInfo.wldAmount} WLD ≈ 1 USDC）`:'用 WLD 付款（即時匯率）'}</button></div></div></section>}

      <footer style={{color:'#666',fontSize:11,lineHeight:1.6}}>v2026-12-23-fix7-verify-wld-price・獨立產品，與 World 官方無關。獎金來自贊助商預付獎金池，非投資、不保證獲利。</footer>
      {toast && <div style={{position:'fixed',bottom:88,left:'50%',transform:'translateX(-50%)',background:'#222',color:'#fff',padding:'10px 16px',borderRadius:999,fontSize:13,maxWidth:'90vw',textAlign:'center'}}>{toast}</div>}
      <nav style={{position:'fixed',bottom:0,left:0,right:0,background:'#111',borderTop:'1px solid #2a2a2a',display:'flex',justifyContent:'center'}}>
        <div style={{display:'flex',width:'100%',maxWidth:560}}>
          {([['shop','店舖'],['play','陪玩'],['pvp','PvP'],['rank','排行'],['pay','付款']] as [Tab,string][]).map(([k,label])=>(
            <button key={k} onClick={()=>{setTab(k);haptic();}} style={{flex:1,padding:'14px 2px',background:'none',border:'none',color:tab===k?'#f97316':'#888',fontWeight:tab===k?700:400,fontSize:14}}>{label}</button>))}
        </div></nav>
    </main>
  );
}
