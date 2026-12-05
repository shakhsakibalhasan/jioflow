// Permanent Clients page: dashboard-style Overview cards above the Client List.
// Counts come from jf_permanent_overview (staff: whole shop or the filtered agent; agents: their own clients).
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=v=>Number(v||0).toLocaleString('en-BD');
const turns=new WeakMap();
const periods201=[['all','Lifetime'],['today','Today'],['7','Last 7 days'],['30','Last 30 days']];
let period201='all';

function periodWindow(value){
 if(value==='all')return {report_start:null,report_end:null};
 const now=new Date(),date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(now),start=new Date(date+'T00:00:00+06:00');
 if(value!=='today')start.setDate(start.getDate()-(Number(value)-1));
 return {report_start:start.toISOString(),report_end:now.toISOString()};
}

const icon=d=>`<span class="metric-icon"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg></span>`;
const ICONS={users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',spark:'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',check:'M20 6 9 17l-5-5',edit:'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z',cart:'M5 4h14v17H5zM9 2h6v4H9zM8 11h8M8 15h8',money:'M3 6h18v12H3zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6',phone:'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.7.6 2.6.7a2 2 0 0 1 1.7 2Z'};

function tiles(data){
 const ranged=!!data?.ranged,rate=Number(data?.total)?100*Number(data.worked||0)/Number(data.total):0;
 return [
  ['Total Permanent',number(data?.total),'users','all','All permanent clients'],
  ['New',number(data?.new),'spark','New','Not worked yet','brand-new201'],
  ['Status Updated',number(data?.worked),'edit',null,rate.toFixed(1)+'% of permanent clients'],
  ['Confirm',number(data?.confirmed),'check','Confirm','Confirmed status','brand-confirmed'],
  [ranged?'Orders (period)':'Orders',number(data?.orders),'cart',null,number(data?.buyers)+' ordering clients'],
  [ranged?'Revenue (period)':'Revenue','৳'+number(data?.revenue),'money',null,'Orders excluding draft and cancelled','metric-dark'],
  ["Today's Callbacks",number(data?.callbacks_today),'phone',null,'Scheduled for today'],
  ...(ranged?[['Contacted (period)',number(data?.contacted),'phone',null,'Calls and status updates']]:[])
 ];
}

function markup(data,loading=false){
 return `<div class="permanent-overview-head201"><div><h2>Overview</h2><p class="small muted">Permanent clients only · status counts are current${data?.ranged?' · orders and revenue: selected period':''}</p></div><label class="permanent-period201"><span class="sr-only">Overview period</span><select data-permanent-period201 aria-label="Overview period">${periods201.map(([v,l])=>`<option value="${v}" ${v===period201?'selected':''}>${l}</option>`).join('')}</select></label></div>
 <div class="permanent-tiles201">${tiles(data).map(([label,value,ic,sub,foot,extra=''])=>`<${sub?'button type="button"':'section'} class="card insight-tile metric-tile permanent-tile201 ${extra}" ${sub?`data-permanent-sub201="${esc(sub)}"`:''} aria-label="${esc(label)}: ${esc(value)}"><span class="tile-label">${esc(label)}</span><div class="metric-balanced"><strong>${loading?'—':esc(value)}</strong><div class="metric-indicators">${icon(ICONS[ic])}</div></div><small class="metric-context">${loading?'Updating totals…':esc(foot)}${sub?' ↗':''}</small></${sub?'button':'section'}>`).join('')}</div>
 <h2 class="permanent-list-title201">Client List</h2>`;
}

export async function bindPermanentOverview201({root,context,client,navigate}){
 const shop=context?.shop;if(!shop||!root?.isConnected)return;
 const turn=(turns.get(root)||0)+1;turns.set(root,turn);const current=()=>root.isConnected&&turns.get(root)===turn;
 let host=root.querySelector('[data-permanent-overview201]');
 if(!host){
  host=root.ownerDocument.createElement('section');host.className='permanent-overview201';host.dataset.permanentOverview201='';
  // Replace the old "New / All statuses" card; the Client List below carries the status tabs now.
  const old=root.querySelector('[data-workspace-action*="permanentTab"]')?.closest('section.card');
  if(old)old.replaceWith(host);else (root.querySelector('.original-restored-view')||root).prepend(host);
 }
 const filter=context.recordFilter||{};
 const paint=(data,loading)=>{
  host.innerHTML=markup(data,loading);
  host.querySelector('[data-permanent-period201]').onchange=e=>{period201=e.target.value;load()};
  host.querySelectorAll('[data-permanent-sub201]').forEach(b=>b.onclick=()=>navigate('permanent',{...filter,entity:'customers',status:'all',sub171:b.dataset.permanentSub201,_page152:0}));
 };
 const load=async()=>{
  paint(null,true);
  try{
   const data=await client.rpc('jf_permanent_overview',{target_shop:shop.id,target_agent:context.accountRole==='Agent'?null:(filter.agent_id||null),...periodWindow(period201)});
   if(!current())return;paint(data,false);
  }catch(error){if(!current())return;host.querySelector('.permanent-tiles201')?.insertAdjacentHTML('afterend',`<p role="alert" class="small">${esc(error.message)}</p>`)}
 };
 await load();
}
