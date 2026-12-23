'use client';
import { PAY_RECEIVER, APP_ID } from '@/lib/config';
import { AuthButton } from '@/components/AuthButton';
import { Verify } from '@/components/Verify';
import { MiniKit } from '@worldcoin/minikit-js';
import { Tokens, tokenToDecimals } from '@worldcoin/minikit-js/commands';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureMiniKit } from '@/lib/minikit';

type Tab = 'lobby' | 'play' | 'pvp' | 'rank' | 'pay';
type Game = 'reaction' | 'memory' | 'quiz';
const GAMES: Record<Game, { name: string; icon: string; tip: string }> = {
  reaction: { name: '閃電反應', icon: '⚡', tip: '等變綠再點，太早點直接出局。盯著畫面中心，手指先放好。' },
  memory: { name: '記憶序列', icon: '🧠', tip: '先記位置，再記圖案。心裡唸出順序，成功率翻倍。' },
  quiz: { name: '快問快答', icon: '🎯', tip: '答對又快分數最高。不確定就選第一直覺，別猶豫。' },
};
const QUIZ = [
  { q: '一打等於幾個？', a: ['10', '12', '16'], c: 1 },
  { q: '台灣最高的山是？', a: ['玉山', '雪山', '阿里山'], c: 0 },
  { q: '水在幾度沸騰（海平面）？', a: ['90°C', '100°C', '120°C'], c: 1 },
  { q: '一週有幾天？', a: ['5', '6', '7'], c: 2 },
  { q: '比特幣的最小單位叫？', a: ['聰', '分', '毫'], c: 0 },
  { q: '三角形內角和？', a: ['90°', '180°', '360°'], c: 1 },
  { q: '人體最大的器官？', a: ['心臟', '肝臟', '皮膚'], c: 2 },
  { q: '光速約每秒？', a: ['30萬公里', '3萬公里', '300萬公里'], c: 0 },
  { q: '一年有幾個月份有31天？', a: ['5', '7', '9'], c: 1 },
  { q: 'H2O 是什麼？', a: ['鹽', '水', '氧氣'], c: 1 },
];
const SYMBOLS = ['🍎', '🚀', '🐑', '⭐', '🔥', '🎲'];
const todayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' });
const dailyGame = (): Game => (['reaction', 'memory', 'quiz'] as Game[])[Math.floor(Date.now() / 86400000) % 3];
const rankOf = (total: number) => total >= 20000 ? '👑 王者' : total >= 10000 ? '💎 鑽石' : total >= 5000 ? '🏆 白金' : total >= 2500 ? '🥇 黃金' : total >= 1000 ? '🥈 白銀' : '🥉 青銅';

export default function AppShell() {
  const [tab, setTab] = useState<Tab>('lobby');
  const [inWorld, setInWorld] = useState(false);
  const [msg, setMsg] = useState('阿導：今天也來贏一場。先打每日挑戰熱身，我陪你。');
  const [board, setBoard] = useState<{ wallet_address: string; total: number; games: number }[]>([]);
  const [mine, setMine] = useState<{ scores: { game: string; score: number; created_at: number }[]; matches: { result: string }[]; rewards: unknown[] } | null>(null);
  const [toast, setToast] = useState('');
  const [wldInfo, setWldInfo] = useState<{ wldAmount: number } | null>(null);
  const [game, setGame] = useState<Game>(dailyGame());
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [challengeCode, setChallengeCode] = useState('');
  const [incoming, setIncoming] = useState<{ id: string; game: Game; creator_score: number; status: string } | null>(null);
  const [local, setLocal] = useState<{ total: number; days: string[]; wins: number; games: number }>({ total: 0, days: [], wins: 0, games: 0 });
  // reaction
  const [rState, setRState] = useState<'idle' | 'wait' | 'go' | 'done'>('idle');
  const [reaction, setReaction] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null); const start = useRef(0);
  // memory
  const [seq, setSeq] = useState<string[]>([]); const [seqShow, setSeqShow] = useState(false); const [seqPick, setSeqPick] = useState<string[]>([]);
  // quiz
  const [quizIdx, setQuizIdx] = useState(-1); const [quizScore, setQuizScore] = useState(0); const quizStart = useRef(0);
  const quizSet = useMemo(() => { const d = Math.floor(Date.now() / 86400000); return [0, 1, 2].map(i => QUIZ[(d + i * 3) % QUIZ.length]); }, []);

  useEffect(() => {
    ensureMiniKit().then(setInWorld); loadRecords();
    fetch('/api/wld-price').then(r => r.json()).then(d => { if (d.wldAmount) setWldInfo(d); }).catch(() => {});
    try { const s = localStorage.getItem('mentor-local'); if (s) setLocal(JSON.parse(s)); } catch {}
    const c = new URLSearchParams(location.search).get('challenge');
    if (c) { setChallengeCode(c.toUpperCase()); fetch(`/api/challenge?code=${encodeURIComponent(c)}`).then(r => r.json()).then(d => {
      if (d.challenge) { setIncoming(d.challenge); setGame(d.challenge.game); setTab('pvp'); setMsg(`阿導：有人向你下戰帖！他在「${GAMES[d.challenge.game as Game]?.name}」拿了 ${d.challenge.creator_score} 分，贏過他就是你的。`); }
    }).catch(() => {}); }
  }, []);
  const haptic = () => { if (MiniKit.isInstalled()) MiniKit.sendHapticFeedback({ hapticsType: 'impact', style: 'light' }).catch(() => {}); };
  const showToast = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3500); };
  async function loadRecords() { try { const d = await (await fetch('/api/records')).json(); setBoard(d.leaderboard || []); setMine(d.mine || null); } catch {} }

  const stats = useMemo(() => {
    const dbTotal = mine ? mine.scores.reduce((a, s) => a + s.score, 0) : 0;
    const total = Math.max(dbTotal, local.total);
    const days = new Set(local.days);
    mine?.scores.forEach(s => days.add(new Date(s.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' })));
    let streak = 0; const d = new Date();
    for (;;) { const k = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' }); if (days.has(k)) { streak++; d.setDate(d.getDate() - 1); } else if (streak === 0 && k === todayKey()) { d.setDate(d.getDate() - 1); } else break; }
    const wins = Math.max(mine?.matches.filter(m => m.result === 'win').length || 0, local.wins);
    const games = Math.max(mine?.scores.length || 0, local.games);
    const badges = [games >= 1 && '🎮 首戰', streak >= 3 && '🔥 連續3天', streak >= 7 && '🌋 連續7天', wins >= 1 && '⚔️ 首勝', wins >= 5 && '🗡️ 五勝', total >= 1000 && '⭐ 千分', total >= 5000 && '💫 五千分'].filter(Boolean) as string[];
    return { total, streak, wins, games, badges, rank: rankOf(total), playedToday: days.has(todayKey()) };
  }, [mine, local]);

  async function recordScore(g: Game, s: number, daily = false) {
    setLastScore(s);
    setLocal(prev => { const next = { total: prev.total + s, days: Array.from(new Set([...prev.days, todayKey()])), wins: prev.wins, games: prev.games + 1 }; try { localStorage.setItem('mentor-local', JSON.stringify(next)); } catch {} return next; });
    try {
      const r = await fetch('/api/records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'score', game: daily ? `daily-${todayKey()}` : g, score: s }) });
      if (r.status === 401) showToast('登入後成績會上排行榜');
      else if (r.ok) loadRecords();
    } catch {}
  }
  function finish(g: Game, s: number, line: string) {
    haptic(); setMsg(line);
    if (incoming && incoming.status === 'open') { acceptChallenge(s); return; }
    recordScore(g, s, g === dailyGame());
  }
  // --- games ---
  function startReaction() { setRState('wait'); setReaction(null); setMsg(`阿導：${GAMES.reaction.tip}`); timer.current = setTimeout(() => { setRState('go'); start.current = Date.now(); }, 800 + Math.random() * 2200); }
  function tapReaction() {
    haptic();
    if (rState === 'wait') { if (timer.current) clearTimeout(timer.current); setRState('idle'); setMsg('阿導：太早了！等變綠再點。深呼吸，再來。'); return; }
    if (rState !== 'go') return;
    const ms = Date.now() - start.current; setReaction(ms); setRState('done');
    const s = Math.max(10, 500 - Math.floor(ms / 2));
    finish('reaction', s, `阿導：${ms}ms，+${s} 分！${ms < 280 ? '這反應是職業級的，敢不敢發挑戰給朋友？' : ms < 380 ? '不錯，再練一次進 300 內。' : '別急，盯中心點，下一把會更快。'}`);
  }
  function startMemory() {
    const s = Array.from({ length: 4 }, () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
    setSeq(s); setSeqPick([]); setSeqShow(true); setMsg(`阿導：${GAMES.memory.tip} 看好順序…`);
    setTimeout(() => setSeqShow(false), 2600);
  }
  function pickSymbol(sym: string) {
    if (seqShow || !seq.length) return; haptic();
    const pick = [...seqPick, sym]; setSeqPick(pick);
    if (pick.length === seq.length) {
      const correct = pick.filter((p, i) => p === seq[i]).length;
      const s = correct * 125;
      setSeq([]);
      finish('memory', s, correct === 4 ? `阿導：全對！+${s} 分，記憶力驚人。` : `阿導：對了 ${correct}/4，+${s} 分。口訣唸出來再試一次。`);
    }
  }
  function startQuiz() { setQuizIdx(0); setQuizScore(0); quizStart.current = Date.now(); setMsg(`阿導：${GAMES.quiz.tip}`); }
  function answerQuiz(i: number) {
    haptic(); const q = quizSet[quizIdx]; const secs = (Date.now() - quizStart.current) / 1000;
    const gain = i === q.c ? Math.max(50, 200 - Math.floor(secs * 15)) : 0;
    const total = quizScore + gain;
    if (quizIdx + 1 >= quizSet.length) { setQuizIdx(-1); finish('quiz', total, `阿導：答完！+${total} 分。${total >= 450 ? '腦袋轉得比手還快。' : '明天換題再戰， streak 別斷。'}`); }
    else { setQuizScore(total); setQuizIdx(quizIdx + 1); quizStart.current = Date.now(); setMsg(gain ? `阿導：答對 +${gain}，下一題！` : '阿導：這題錯了，下一題討回來。'); }
  }
  // --- challenge ---
  async function createChallenge() {
    if (lastScore == null) { showToast('先打一場，用你的分數下戰帖'); return; }
    try {
      const r = await fetch('/api/challenge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, score: lastScore }) });
      if (r.status === 401) { showToast('先錢包登入才能發挑戰'); setTab('lobby'); return; }
      const d = await r.json(); if (!d.code) throw new Error();
      setChallengeCode(d.code);
      const link = `${location.origin}/?challenge=${d.code}`;
      const text = `⚔️ 我在 Mentor PvP「${GAMES[game].name}」拿了 ${lastScore} 分，你敢挑戰嗎？\nWorld App 開啟：https://world.org/mini-app?app_id=${APP_ID}\n挑戰連結：${link}（房間碼 ${d.code}）`;
      if (navigator.share) await navigator.share({ text }).catch(() => {});
      else { await navigator.clipboard.writeText(text).catch(() => {}); showToast('挑戰連結已複製，貼給朋友'); }
      setMsg(`阿導：戰帖已發！房間碼 ${d.code}。朋友點連結打同一個遊戲，贏過你的 ${lastScore} 分才算贏。`);
    } catch { showToast('發挑戰失敗，稍後再試'); }
  }
  async function acceptChallenge(s: number) {
    try {
      const r = await fetch('/api/challenge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'accept', code: incoming!.id, score: s }) });
      if (r.status === 401) { showToast('先錢包登入，挑戰結果才算數'); return; }
      const d = await r.json();
      if (d.success) {
        setLocal(prev => { const next = { ...prev, total: prev.total + s, wins: prev.wins + (d.win ? 1 : 0), games: prev.games + 1, days: Array.from(new Set([...prev.days, todayKey()])) }; try { localStorage.setItem('mentor-local', JSON.stringify(next)); } catch {} return next; });
        setMsg(d.win ? `阿導：贏了！你 ${s} 分 vs 對手 ${d.creatorScore} 分。發一張戰帖回去，讓他復仇。` : `阿導：惜敗，你 ${s} 分 vs 對手 ${d.creatorScore} 分。復盤完再發挑戰討回來。`);
        setIncoming({ ...incoming!, status: 'done' }); loadRecords();
      } else showToast(d.error === 'cannot play own challenge' ? '這是你自己的戰帖' : '挑戰已結束');
    } catch { showToast('挑戰結算失敗'); }
  }
  function shareCard() {
    const c = document.createElement('canvas'); c.width = 800; c.height = 1000;
    const x = c.getContext('2d')!; x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, 800, 1000);
    x.fillStyle = '#f97316'; x.font = 'bold 54px system-ui'; x.fillText('Mentor PvP Shop', 60, 110);
    x.fillStyle = '#eee'; x.font = '40px system-ui';
    x.fillText(`${GAMES[game].icon} ${GAMES[game].name}`, 60, 220);
    x.font = 'bold 150px system-ui'; x.fillStyle = '#f97316'; x.fillText(String(lastScore ?? stats.total), 60, 420);
    x.font = '38px system-ui'; x.fillStyle = '#ccc';
    x.fillText(`段位 ${stats.rank}・連續 ${stats.streak} 天`, 60, 520);
    x.fillText('AI 教練陪你打真人，你敢挑戰嗎？', 60, 620);
    x.fillStyle = '#888'; x.font = '30px system-ui'; x.fillText('world.org/mini-app 搜尋 Mentor PvP Shop', 60, 720);
    c.toBlob(async b => {
      if (!b) return; const f = new File([b], 'mentor-pvp-card.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text: `我在 Mentor PvP 拿了 ${lastScore ?? stats.total} 分，你敢挑戰嗎？https://world.org/mini-app?app_id=${APP_ID}` }).catch(() => {});
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'mentor-pvp-card.png'; a.click(); showToast('戰績卡已下載'); }
    });
  }
  async function pay(token: 'USDC' | 'WLD') {
    if (!(await ensureMiniKit()) || !PAY_RECEIVER) { showToast('付款需在 World App 內開啟'); return; }
    let wld = wldInfo?.wldAmount || 0;
    if (token === 'WLD' && !wld) { try { const d = await (await fetch('/api/wld-price')).json(); wld = Number(d.wldAmount || 0); if (wld) setWldInfo(d); } catch {} }
    if (token === 'WLD' && !wld) { showToast('WLD 匯率取得失敗，稍後再試'); return; }
    try {
      const initRes = await fetch('/api/generate-nonce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, amount: token === 'USDC' ? 1 : wld }) });
      if (!initRes.ok) { showToast(initRes.status === 401 ? '先完成錢包登入再付款' : '付款初始化失敗'); return; }
      const { id } = await initRes.json();
      const result = await MiniKit.pay({ reference: id, to: PAY_RECEIVER, tokens: [{ symbol: token === 'USDC' ? Tokens.USDC : Tokens.WLD, token_amount: tokenToDecimals(token === 'USDC' ? 1 : wld, token === 'USDC' ? Tokens.USDC : Tokens.WLD).toString() }], description: 'Mentor shop entry (sponsor prize pool, no return guarantee)' });
      const data = await (await fetch('/api/confirm-payment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payload: result.data, reference: id }) })).json();
      showToast(data.success ? '付款已後端驗證 ✓' : '付款已送出，後端驗證處理中');
    } catch { showToast('付款取消或失敗'); }
  }
  const btn = (bg = '#f97316', color = '#111'): React.CSSProperties => ({ background: bg, color, border: '1px solid #333', borderRadius: 14, padding: '15px 18px', fontWeight: 800, fontSize: 16, cursor: 'pointer', width: '100%' });
  const card: React.CSSProperties = { background: '#141414', border: '1px solid #2a2a2a', borderRadius: 18, padding: 16, marginBottom: 12 };
  const dg = dailyGame();
  const gameArea = (
    <div style={card}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {(Object.keys(GAMES) as Game[]).map(g => (
          <button key={g} onClick={() => { setGame(g); setMsg(`阿導：${GAMES[g].tip}`); }} style={{ flex: 1, padding: '10px 2px', borderRadius: 12, border: `1px solid ${game === g ? '#f97316' : '#333'}`, background: game === g ? '#2a1607' : '#1c1c1c', color: '#eee', fontWeight: 700, fontSize: 14 }}>{GAMES[g].icon} {GAMES[g].name}{g === dg ? '・今日' : ''}</button>
        ))}
      </div>
      {game === 'reaction' && <button onClick={rState === 'idle' || rState === 'done' ? startReaction : tapReaction} style={{ ...btn(rState === 'go' ? '#22c55e' : rState === 'wait' ? '#7f1d1d' : '#f97316', '#fff'), height: 170, fontSize: 22 }}>
        {rState === 'idle' ? '⚡ 點我開始' : rState === 'wait' ? '等變綠…' : rState === 'go' ? '點！' : `反應 ${reaction}ms・再來一局`}</button>}
      {game === 'memory' && <div>
        <div style={{ height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, letterSpacing: 8 }}>{seqShow ? seq.join('') : seq.length ? seqPick.join('') || '依序點出剛才的圖案' : '🧠'}</div>
        {seq.length && !seqShow ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>{SYMBOLS.map(s => <button key={s} onClick={() => pickSymbol(s)} style={{ ...btn('#1c1c1c', '#eee'), fontSize: 28, padding: 12 }}>{s}</button>)}</div>
          : <button style={btn()} onClick={startMemory} disabled={seqShow}>{seqShow ? '記住它…' : '開始記憶挑戰'}</button>}
      </div>}
      {game === 'quiz' && (quizIdx < 0
        ? <button style={{ ...btn(), height: 120, fontSize: 20 }} onClick={startQuiz}>🎯 開始快問快答（3題）</button>
        : <div><p style={{ fontSize: 19, fontWeight: 700 }}>第 {quizIdx + 1}/3 題：{quizSet[quizIdx].q}</p>
          <div style={{ display: 'grid', gap: 8 }}>{quizSet[quizIdx].a.map((a, i) => <button key={i} style={btn('#1c1c1c', '#eee')} onClick={() => answerQuiz(i)}>{a}</button>)}</div></div>)}
      {lastScore != null && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
        <button style={btn('#1c1c1c', '#f97316')} onClick={createChallenge}>⚔️ 發好友挑戰</button>
        <button style={btn('#1c1c1c', '#eee')} onClick={shareCard}>🖼️ 分享戰績卡</button>
      </div>}
    </div>
  );
  return (
    <main style={{ background: 'radial-gradient(120% 60% at 50% 0%, #2a1607 0%, #0a0a0a 55%)', color: '#eee', minHeight: '100dvh', fontFamily: 'system-ui,sans-serif', padding: '16px 16px 100px', maxWidth: 560, margin: '0 auto' }}>
      <h1 style={{ fontSize: 27, margin: '4px 0' }}>AI 教練陪你打真人 <span style={{ color: '#f97316' }}>| Mentor PvP</span></h1>
      <p style={{ color: '#aaa', fontSize: 13, marginTop: 0 }}>技巧對戰・World ID 一人一號・獎金來自贊助商預付獎金池</p>
      {!inWorld && <p style={{ color: '#f59e0b', fontSize: 12, border: '1px solid #3a2a10', background: '#1a1206', borderRadius: 10, padding: '8px 10px' }}>目前不在 World App 內：可先試玩；登入、真人驗證、付款請在 World App 開啟。</p>}
      <div style={{ ...card, borderColor: '#f97316', display: 'flex', gap: 12 }}>
        <div style={{ fontSize: 44 }}>🦉</div>
        <div><strong style={{ color: '#f97316' }}>阿導教練</strong><p style={{ lineHeight: 1.65, margin: '4px 0' }}>{msg}</p>
        <p style={{ color: '#aaa', fontSize: 13, margin: 0 }}>{stats.rank}・總分 {stats.total}・🔥連續 {stats.streak} 天・勝場 {stats.wins}</p>
        {stats.badges.length > 0 && <p style={{ fontSize: 13, margin: '6px 0 0' }}>{stats.badges.join('　')}</p>}</div>
      </div>

      {tab === 'lobby' && <section>
        <div style={{ ...card, background: 'linear-gradient(135deg,#3a1c05,#141414)', borderColor: '#f97316' }}>
          <h2 style={{ margin: '0 0 6px' }}>{GAMES[dg].icon} 今日挑戰：{GAMES[dg].name}</h2>
          <p style={{ color: '#ccc', lineHeight: 1.6 }}>{stats.playedToday ? '今天已完成，streak 保住了。還能刷分衝榜。' : '完成今天的挑戰，連續天數 +1。技巧決定分數，沒有運氣成分。'}</p>
          <button style={btn()} onClick={() => { setGame(dg); setTab('play'); setMsg(`阿導：${GAMES[dg].tip}`); }}>{stats.playedToday ? '再刷一場' : '開始今日挑戰'}</button>
        </div>
        <div style={card}><h3 style={{ marginTop: 0 }}>🏆 排行榜 TOP 5</h3>
          {board.length === 0 ? <p style={{ color: '#aaa' }}>還沒有紀錄。登入後打一場，第一名就是你。</p>
            : board.slice(0, 5).map((r, i) => <p key={i} style={{ color: '#ddd', margin: '6px 0' }}>{['🥇', '🥈', '🥉', '4.', '5.'][i]} {String(r.wallet_address).slice(0, 6)}…{String(r.wallet_address).slice(-4)}・{r.total} 分・{r.games} 局</p>)}
          <button style={{ ...btn(), marginTop: 8 }} onClick={() => setTab('pvp')}>⚔️ 開始對戰</button>
        </div>
        <details style={card}><summary style={{ fontWeight: 700, cursor: 'pointer' }}>🔐 帳號：錢包登入＋真人驗證</summary>
          <p style={{ color: '#aaa', fontSize: 13 }}>先登入，再做真人驗證。登入後成績上榜、能發好友挑戰。</p>
          <AuthButton /><div style={{ height: 10 }} /><Verify action="mentor-shop-verify" />
        </details>
      </section>}

      {tab === 'play' && <section><h2>🎮 陪玩訓練場</h2>{gameArea}
        <p style={{ color: '#888', fontSize: 13, lineHeight: 1.6 }}>新手先在這裡熱身，阿導陪你練。打完一場就能發好友挑戰或分享戰績卡。</p></section>}

      {tab === 'pvp' && <section><h2>⚔️ PvP 對戰</h2>
        {incoming && incoming.status === 'open'
          ? <div style={{ ...card, borderColor: '#f97316' }}><strong>戰帖房間 {incoming.id}</strong><p style={{ color: '#ccc' }}>對手在「{GAMES[incoming.game]?.name}」拿了 {incoming.creator_score} 分。打同一遊戲，贏過他。</p></div>
          : <div style={card}><p style={{ color: '#ccc', lineHeight: 1.7 }}>非同步真人對戰：你先打一場發戰帖，朋友點連結打同題，分數高者勝。World ID 防刷號。</p></div>}
        {gameArea}
        <div style={card}><h3 style={{ marginTop: 0 }}>輸入房間碼應戰</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={challengeCode} onChange={e => setChallengeCode(e.target.value.toUpperCase())} placeholder="例如 ABC234" style={{ flex: 1, background: '#0a0a0a', border: '1px solid #333', borderRadius: 12, color: '#eee', padding: '12px', fontSize: 16, textTransform: 'uppercase' }} />
            <button style={{ ...btn(), width: 'auto' }} onClick={() => { location.search = `?challenge=${challengeCode}`; }}>應戰</button>
          </div></div>
      </section>}

      {tab === 'rank' && <section><div style={card}><h2 style={{ marginTop: 0 }}>🏆 排行榜</h2>
        {board.length === 0 ? <p style={{ color: '#aaa' }}>還沒有紀錄。登入後玩一局，第一名就是你。</p>
          : board.map((r, i) => <p key={i} style={{ color: '#ddd', margin: '6px 0' }}>{i + 1}. {String(r.wallet_address).slice(0, 6)}…{String(r.wallet_address).slice(-4)}・總分 {r.total}・{r.games} 局・{rankOf(r.total)}</p>)}
        <button style={btn('#1c1c1c', '#eee')} onClick={loadRecords}>重新整理</button></div>
        <div style={card}><h3 style={{ marginTop: 0 }}>我的戰績</h3>
          <p style={{ color: '#ccc', lineHeight: 1.8 }}>{stats.rank}・總分 {stats.total}・{stats.games} 局・勝場 {stats.wins}・🔥連續 {stats.streak} 天<br />{stats.badges.join('　') || '打第一場拿「🎮 首戰」徽章'}</p>
          <button style={btn('#1c1c1c', '#eee')} onClick={shareCard}>🖼️ 分享戰績卡</button></div>
      </section>}

      {tab === 'pay' && <section><div style={card}><h2 style={{ marginTop: 0 }}>💳 入場支付</h2>
        <p style={{ color: '#ccc', lineHeight: 1.7 }}>入場 1 USDC（或等值 WLD 即時匯率），進贊助獎金池賽事。不保管本金、不保證獲利、到期不自動扣款。</p>
        <div style={{ display: 'grid', gap: 10 }}><button style={btn()} onClick={() => pay('USDC')}>用 USDC 付款（1 USDC）</button>
        <button style={btn('#1c1c1c', '#eee')} onClick={() => pay('WLD')}>{wldInfo ? `用 WLD 付款（約 ${wldInfo.wldAmount} WLD ≈ 1 USDC）` : '用 WLD 付款（即時匯率）'}</button></div></div></section>}

      <footer style={{ color: '#666', fontSize: 11, lineHeight: 1.6 }}>v2026-12-23-v9-lobby・獨立產品，與 World 官方無關。獎金來自贊助商預付獎金池，非投資、不保證獲利。</footer>
      {toast && <div style={{ position: 'fixed', bottom: 88, left: '50%', transform: 'translateX(-50%)', background: '#222', color: '#fff', padding: '10px 16px', borderRadius: 999, fontSize: 13, maxWidth: '90vw', textAlign: 'center', zIndex: 9 }}>{toast}</div>}
      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#111', borderTop: '1px solid #2a2a2a', display: 'flex', justifyContent: 'center' }}>
        <div style={{ display: 'flex', width: '100%', maxWidth: 560 }}>
          {([['lobby', '🏠 大廳'], ['play', '🎮 陪玩'], ['pvp', '⚔️ PvP'], ['rank', '🏆 排行'], ['pay', '💳 付款']] as [Tab, string][]).map(([k, label]) => (
            <button key={k} onClick={() => { setTab(k); haptic(); }} style={{ flex: 1, padding: '14px 2px', background: 'none', border: 'none', color: tab === k ? '#f97316' : '#888', fontWeight: tab === k ? 800 : 400, fontSize: 14 }}>{label}</button>))}
        </div></nav>
    </main>
  );
}
