// Dashboard comparisons: every box shows the same number for the comparison period.
// Lifetime -> today's figure; Today -> yesterday; Last 7 / 30 days -> the 7 / 30 days before;
// This month -> the same days last month; Last month -> the month before; custom -> the same length before.
import {paintMetricTrend} from './metric-trend.mjs?v=cb589dfdb4';

const DAY=86400000,TZ=21600000; // Asia/Dhaka is UTC+6 all year
const dhaka=ms=>new Date(ms+TZ); // read with getUTC*
const dhakaMidnight=(y,m,d)=>Date.UTC(y,m,d)-TZ;

export function compareWindow201(reportWindow={},now=Date.now()){
 if(!reportWindow.report_start){
  const t=dhaka(now),start=dhakaMidnight(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate());
  return {mode:'today',label:'Today',window:{report_start:new Date(start).toISOString(),report_end:new Date(start+DAY).toISOString()}};
 }
 const s=Date.parse(reportWindow.report_start),e=Date.parse(reportWindow.report_end||new Date(now).toISOString()),len=Math.max(DAY,e-s),ds=dhaka(s);
 const midnight=ds.getUTCHours()===0&&ds.getUTCMinutes()===0;
 const iso=ms=>new Date(ms).toISOString(),win=(a,b)=>({report_start:iso(a),report_end:iso(b)});
 const shiftMonths=(ms,n)=>{const d=dhaka(ms),y=d.getUTCFullYear(),m=d.getUTCMonth()+n,day=d.getUTCDate(),last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return dhakaMidnight(y,m,Math.min(day,last))+(ms-dhakaMidnight(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()))};
 if(midnight&&ds.getUTCDate()===1){
  const yearStart=ds.getUTCMonth()===0,nextMonth=dhakaMidnight(ds.getUTCFullYear(),ds.getUTCMonth()+1,1),nextYear=dhakaMidnight(ds.getUTCFullYear()+1,0,1);
  if(yearStart&&e===nextYear)return {mode:'previous',label:'Prev year',window:win(dhakaMidnight(ds.getUTCFullYear()-1,0,1),s)};
  if(yearStart&&e>nextMonth&&e<nextYear)return {mode:'previous',label:'Last year',window:win(dhakaMidnight(ds.getUTCFullYear()-1,0,1),shiftMonths(e,-12))};
  if(e===nextMonth)return {mode:'previous',label:'Prev month',window:win(dhakaMidnight(ds.getUTCFullYear(),ds.getUTCMonth()-1,1),s)};
  if(e<nextMonth)return {mode:'previous',label:'Last month',window:win(dhakaMidnight(ds.getUTCFullYear(),ds.getUTCMonth()-1,1),shiftMonths(e,-1))};
 }
 const days=Math.round(len/DAY),today=dhaka(now),isToday=midnight&&days===1&&ds.getUTCFullYear()===today.getUTCFullYear()&&ds.getUTCMonth()===today.getUTCMonth()&&ds.getUTCDate()===today.getUTCDate();
 const label=days===1?(isToday?'Yesterday':'Prev day'):'Prev '+days+' days';

 return {mode:'previous',label,window:win(s-len,s)};
}

const money=v=>'৳'+Number(v||0).toLocaleString('en-BD',{maximumFractionDigits:2});
const plain=v=>Number(v||0).toLocaleString('en-BD');
const FINANCE={Revenue:'revenue',Profit:'profit','Net profit':'profit','Product cost':'product_cost','Courier COD Pending':'cod_pending'};
const METRIC155={confirmed_customers:'confirmed_customers',orders_created:'orders_created',booked155:'booked155'};
const rate=s=>{const d=Number(s?.delivered||0),r=Number(s?.returned||0),t=d+r;return t?[100*d/t,100*r/t]:[0,0]};

// Paint the comparison line and change badge on every dashboard box.
export async function paintComparisons201({root,client,shop,agentId=null,reportWindow={},metrics={},current=()=>true,getSummary=()=>null,getFinance=()=>null,financeAllowed=false,readSummary}){
 const cmp=compareWindow201(reportWindow);
 const tiles=[...root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile')];if(!tiles.length)return;
 const label=t=>(t.querySelector('.label,.tile-label')?.textContent||'').replace('↗','').trim();
 const curWindow=cmp.mode==='today'?cmp.window:{report_start:reportWindow.report_start,report_end:reportWindow.report_end};
 const settle=p=>p.then(v=>v,()=>null);
 const [prevSummary,prevKpi,prevFinance,assign]=await Promise.all([
  settle(readSummary({target_shop:shop.id,...cmp.window})),
  settle(client.rpc('jf_dashboard_kpi155',{target_shop:shop.id,target_agent:agentId,...cmp.window})),
  financeAllowed?settle(client.rpc('jf_order_finance167',{target_shop:shop.id,...cmp.window})):null,
  settle(client.rpc('jf_assignment_changes201',{target_shop:shop.id,target_agent:agentId,cur_start:curWindow.report_start,cur_end:curWindow.report_end,prev_start:cmp.mode==='today'?null:cmp.window.report_start,prev_end:cmp.mode==='today'?null:cmp.window.report_end}))]);
 if(!current())return;
 const prev=Object.assign({},prevSummary||{},prevKpi||{}),now=Object.assign({},getSummary()||{}),fin=getFinance()||{};
 for(const tile of tiles){
  const name=label(tile),line=tile.querySelector('.previous-line'),badge=tile.querySelector('.change-badge');
  let cur=null,old=null,fmt=plain,text=null;
  if(FINANCE[name]&&financeAllowed){cur=fin[FINANCE[name]];old=prevFinance?.[FINANCE[name]];fmt=money}
  else if(name==='Delivery / Return Rate'){const [d,r]=rate(prev);text=cmp.label+': '+d.toFixed(1)+'% / '+r.toFixed(1)+'%';cur=rate(now)[0];old=d}
  else if(name==='Assigned'||name==='Unassigned'){const k=name==='Assigned'?'assigned':'unassigned';const a=assign?.current?.[k],b=assign?.previous?.[k];
   if(a!=null){text=cmp.mode==='today'?'Today: +'+plain(a):cmp.label+': +'+plain(b);cur=a;old=b}}
  else{const key=tile.dataset.metric155?METRIC155[tile.dataset.metric155]:metrics[name]?.[0];if(!key)continue;cur=now[key];old=prev[key];if(['revenue','avg_order_value'].includes(key))fmt=money;else if(key==='purchase_rate')fmt=v=>Number(v||0).toFixed(1)+'%'}
  if(line){line.textContent=text==null&&old==null?'':text??(cmp.label+': '+fmt(old));line.title=line.textContent}
  if(badge){if(cmp.mode==='today'){badge.hidden=true}else{badge.hidden=false;paintMetricTrend(tile,cur,old)}}
 }
}
