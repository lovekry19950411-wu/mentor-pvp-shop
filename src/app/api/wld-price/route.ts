import { NextResponse } from 'next/server';
// Free public price sources, no API key. 1 USDC entry -> WLD equivalent.
const FALLBACK_USD = 0.2424;
async function tryJson(url:string){ const r=await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(6000)}); if(!r.ok) throw new Error(String(r.status)); return r.json(); }
export async function GET(){
  let usd=0, source='fallback';
  try{ const d=await tryJson('https://api.coinbase.com/v2/prices/WLD-USD/spot'); usd=Number(d?.data?.amount); source='coinbase'; }catch{}
  if(!(usd>0)){ try{ const d=await tryJson('https://api.kraken.com/0/public/Ticker?pair=WLDUSD'); usd=Number(d?.result?.WLDUSD?.c?.[0]); source='kraken'; }catch{} }
  if(!(usd>0)){ try{ const d=await tryJson('https://api.coingecko.com/api/v3/simple/price?ids=worldcoin-wld&vs_currencies=usd'); usd=Number(d?.['worldcoin-wld']?.usd); source='coingecko'; }catch{} }
  if(!(usd>0)){ usd=FALLBACK_USD; source='fallback'; }
  const wldAmount=Math.ceil((1/usd)*10000)/10000;
  return NextResponse.json({success:true,wldUsd:usd,usdcAmount:1,wldAmount,source,updatedAt:new Date().toISOString()},{headers:{'cache-control':'public, max-age=60'}});
}
