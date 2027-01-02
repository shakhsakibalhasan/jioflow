import {paintComparisons201} from './metric-compare201.mjs';
import {simplifyAgentDashboard118} from './agent-workspace.mjs';
import {compactOrdersSummary167} from './workspace-design.mjs';
import {pullChoices,canTakeMoreOrders,isApprovedAvailableChoice} from './order-pull-options.mjs';
import {renderPullEditor221,readPullConfig221,pullSummary221} from './pull-editor221.mjs';
import {openPageOptions} from './page-options.mjs';
import {bindFollowupSectionSettings174,loadTagDefinitions} from './custom-statuses.mjs';
import {bindEditableFilterLabels} from './filter-labels.mjs';
import {bindPerformerHero} from './performer-hero.mjs';
import {bindSourceReportChart} from './source-report-chart.mjs';
import {openAssignmentPicker,openUnassignmentPicker153} from './assignment-picker.mjs';
import {paintMetricTrend} from './metric-trend.mjs';
import {cachedReadRpc,recordPage,invalidateRecordPages} from './record-cache.mjs';
import {bindRecordPanel} from './record-panel.mjs';
import {recordTarget,recordStatus,followupTarget201} from './record-routing.mjs';
import {startSlotLayout,applySlotLayout,editableLayoutElements,repairDashboardMetricRows} from './slot-layout.mjs';
import {readImportFile} from './live-customer-import.mjs';
import {bindLiveOrders} from './online-orders.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const field=(label,name,value='',extra='')=>`<label class="field">${esc(label)}<input name="${esc(name)}" value="${esc(value)}" ${extra}></label>`;
const lines=(label,name,values=[])=>`<label class="field">${esc(label)} · one per line<textarea name="${name}" rows="4">${esc(values.join('\n'))}</textarea></label>`;
const revisions=new WeakMap();
const metricSnapshots168=new Map();
const metricLabel168=tile=>tile.querySelector('.label,.tile-label')?.textContent.replace('↗','').trim();
const metricExtras201=new Map();
export function rememberMetricExtras201(root,key){const saved=new Map();root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(tile=>{const line=tile.querySelector('.previous-line'),badge=tile.querySelector('.change-badge');saved.set(metricLabel168(tile),{line:line?.textContent??null,badge:badge?.textContent??null,cls:badge?.className??null,hidden:badge?.hidden??false})});metricExtras201.delete(key);metricExtras201.set(key,saved);if(metricExtras201.size>40)metricExtras201.delete(metricExtras201.keys().next().value)}
function restoreMetricExtras201(root,key){const saved=metricExtras201.get(key);root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(tile=>{const x=saved?.get(metricLabel168(tile)),line=tile.querySelector('.previous-line'),badge=tile.querySelector('.change-badge');if(x){if(line&&x.line!=null)line.textContent=x.line;if(badge&&x.badge!=null){badge.textContent=x.badge;badge.className=x.cls;badge.hidden=x.hidden}}else if(line&&/^Previous( comparison unavailable|: Not applicable)/.test(line.textContent.trim()))line.textContent=''})}
export function restoreMetrics168(root,key){restoreMetricExtras201(root,key);const saved=metricSnapshots168.get(key);if(!saved)return;root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(tile=>{const value=saved.get(metricLabel168(tile)),strong=tile.querySelector('strong');if(value!=null&&strong)strong.textContent=value});}
export function rememberMetrics168(root,key){const saved=new Map(metricSnapshots168.get(key)||[]);root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(tile=>{const value=tile.querySelector('strong')?.textContent;if(value&&value!=='—')saved.set(metricLabel168(tile),value)});metricSnapshots168.delete(key);metricSnapshots168.set(key,saved);if(metricSnapshots168.size>40)metricSnapshots168.delete(metricSnapshots168.keys().next().value);}

const PRODUCT_UPLOAD148='[data-original-preview="productCSVDialog"],[data-workspace-action="productCSVDialog()"]';
let productImport148=null,productCapture148=false;
function captureProductUpload148(doc){if(productCapture148||!doc)return;productCapture148=true;doc.addEventListener('click',e=>{const b=e.target?.closest?.(PRODUCT_UPLOAD148);if(!b||!productImport148||!productImport148.root.isConnected)return;e.preventDefault();e.stopPropagation();productImport148.open()},true)}

export async function bindWorkspaceTools({root,context,client,openForm,reload,navigate,openRecord}){
 const {shop,profile,members=[],profiles=[],records={},section,accountRole}=context||{};if(!shop||!root.isConnected)return;root.classList.toggle('settings-premium141',section==='settings'||section==='platformsettings');
 const turn=(revisions.get(root)||0)+1;revisions.set(root,turn);const current=()=>root.isConnected&&revisions.get(root)===turn;
 const membership=members.find(m=>m.shop_id===shop.id&&m.user_id===profile.id),staff=accountRole!=='Agent';
 const permitted=key=>key==='assign'&&context.supervisorCanWork===true||key==='settings'&&context.supervisorCanLayout===true||accountRole==='Creator'||accountRole==='Owner'||membership?.status==='active'&&membership.permissions?.[key]===true;
 const notice=message=>{const n=document.getElementById('online-data-error')||root.querySelector('.original-connection-notice');if(n){n.hidden=false;n.textContent=message}};
 const selected=new Set();let financeAction=null;
 // Start the record request before optional settings, report and layout requests.
 const panelReady=bindRecordPanel({root,context,client,openForm,reload,navigate,openRecord,selected,onFinance:permitted('profit')?id=>financeAction?.(id):null,permitted:key=>permitted(key)||accountRole==='Agent'&&membership?.permissions?.[key]===true,isCurrent:current});
 const run=(tool,details={})=>client.rpc('jf_workspace_tools',{target_shop:shop.id,tool,details});
 const guarded=fn=>async()=>{try{await fn()}catch(e){if(current())notice(e.message)}};
 const productImport=()=>{const dialog=openForm('Import products',`<p>CSV / .xlsx columns: SKU, Product Name, Sale Price. Optional: Cost, Description, Active. Matching SKU updates the existing product.</p><p><a href="data:text/csv;charset=utf-8,sku%2Cname%2Cprice%2Ccost%2Cdescription%2Cactive%0AECO-NEW%2CExample%20Product%2C590%2C%2C%2Ctrue%0A" download="product-template.csv">Download template</a></p><label class="field">Product file<input type="file" name="file" accept=".csv,.xlsx" required></label><p data-product-import-progress role="status"></p>`,async f=>{const file=f.get('file');if(!file?.size||!/\.(csv|xlsx)$/i.test(file.name))throw Error('Choose a CSV or .xlsx file.');const table=await readImportFile(file),headers=(table[0]||[]).map(h=>String(h).toLowerCase().replace(/[^a-z0-9]/g,''));const col=names=>headers.findIndex(h=>names.includes(h));const sku=col(['sku','productcode','code']),name=col(['productname','name']),price=col(['saleprice','sellingprice','price']);if([sku,name,price].some(i=>i<0))throw Error('SKU, Product Name and Sale Price columns are required.');for(let i=1;i<table.length;i++){if(!current())throw Error('Import stopped because the page changed. Re-upload the same file to continue by SKU.');const row=table[i],code=String(row[sku]||'').trim(),title=String(row[name]||'').trim(),amount=Number(row[price]);if(!code||!title||!Number.isFinite(amount)||amount<0)throw Error('Check product row '+(i+1));const existing=(await client.query('jf_products','select=id,description&shop_id=eq.'+shop.id+'&sku=eq.'+encodeURIComponent(code)+'&archived_at=is.null&limit=1'))?.[0];const details={sku:code,name:title,sale_price:amount};const description=col(['description']);if(description>=0)details.description=String(row[description]||'');else if(existing)details.description=existing.description||'';const active=col(['active','status']);if(active>=0)details.active=!['false','inactive','0','no'].includes(String(row[active]).toLowerCase());const cost=col(['cost','unitcost','costprice']);if(cost>=0&&permitted('profit')&&row[cost]!=='')details.unit_cost=Number(row[cost]);await client.rpc('jf_save_product',{target_shop:shop.id,product_id:existing?.id||null,details});dialog.querySelector('[data-product-import-progress]').textContent=i+'/'+(table.length-1)+' products saved'}await reload()});return dialog};
 // The Products "Upload CSV" button sits in the page header, outside this root, and carries the
 // design-preview click handler. A capture listener opens the live import before that handler runs.
 if(permitted('products')){productImport148={root,open:guarded(()=>productImport())};captureProductUpload148(root.ownerDocument);(root.closest('#view')||root.ownerDocument).querySelectorAll(PRODUCT_UPLOAD148).forEach(b=>{b.disabled=false;b.removeAttribute('title')})}
 if(section==='orders')compactOrdersSummary167(root,permitted('profit'));if(!['dashboard','profit','profitdetail','agentreports','agentdetail','orders'].includes(section))root.querySelectorAll('.stats,.section-overview,.overview-charts,.dashboard-metrics,.dashboard-actions,.metric-tile,.insight-tile,.overview-tile').forEach(el=>el.remove());
 ensureDashboardCards155(root,section);if(accountRole==='Agent'&&section==='dashboard')simplifyAgentDashboard118(root);
 const reportWindow=context.recordFilter?.report_start?{report_start:context.recordFilter.report_start,report_end:context.recordFilter.report_end}:globalThis.window?.JioFlowOriginalViews?.reportWindow?.()||{};
 const metricScope168=JSON.stringify([profile.id,shop.id,context.recordFilter?.workspace_agent||context.recordFilter?.agent_id||'',section,reportWindow]);restoreMetrics168(root,metricScope168);
 const capture=promise=>promise.then(value=>({value}),error=>({error}));const unwrap=result=>{if(result.error)throw result.error;return result.value};
 const summaryNeeded=['dashboard','profit','profitdetail','agentreports','agentdetail','orders'].includes(section);
 const kpiTask155=summaryNeeded?capture(client.rpc('jf_dashboard_kpi155',{target_shop:shop.id,target_agent:context.recordFilter?.agent_id||null,...reportWindow})):null;
 const summaryTask=summaryNeeded?capture(Promise.resolve().then(()=>cachedReadRpc(client,'jf_workspace_summary',{target_shop:shop.id,...reportWindow}))):null;
 const previousTask=null;/* comparisons: see paintComparisons201 below */
 const financeTask=['dashboard','profit','profitdetail','agentreports','orders'].includes(section)&&permitted('profit')?capture(client.rpc('jf_order_finance167',{target_shop:shop.id,...reportWindow})):null;
 const agentTask=['dashboard','agentreports','agentdetail'].includes(section)&&staff?capture(client.rpc('jf_agent_totals',{target_shop:shop.id})):null;
 const browse=(entity='customers',status='all',agent_id=null,source='')=>{const destination=entity==='orders'?'orders':'followups';if(status==='processing188')return navigate('followups',{group171:'assigned',sub171:'processing176',status:'all',...reportWindow});if(section==='dashboard'){root.ownerDocument.documentElement.dataset.jfRecordScroll=destination+':'+shop.id;root.ownerDocument.documentElement.dataset.jfRecordScrollAt=String(Date.now())}/* Dashboard boxes open the matching Follow-ups tab; order/money boxes open Profit (the old Orders page is retired). */const s201=recordStatus(status);if(entity==='orders'&&s201!=='confirmed')return navigate('profit',{entity:'orders',status:'confirmed',...(agent_id?{agent_id}:{}),...reportWindow});const t201=followupTarget201(s201);return navigate(t201.section,{...t201.filters,...(agent_id?{agent_id}:{}),...(source?{source}:{}),...reportWindow})};
 let financeCache=null,reportTotals=null,currentSummary=null;
 const isOrders=['orders','courier'].includes(section);
 const metrics={
 'All customers':['customers','all','customers'],'Total customers':['customers','all','customers'],'Assigned':['assigned','assigned','customers'],'Unassigned':['unassigned','unassigned','customers'],
 'Processing':['processing188','processing188','customers'],'Completed':[isOrders?'delivered':'completed',isOrders?'delivered':'completed',isOrders?'orders':'customers'],
 'Pending Follow-up':['pending','pending','customers'],'Pending follow-up':['pending','pending','customers'],'Permanent Customer':['permanent','permanent','customers'],
 'Connected':['connected','connected','customers'],'Not Connected':['not_connected','not_connected','customers'],'Not connected':['not_connected','not_connected','customers'],'Positive':['positive','positive','customers'],'Negative':['negative','negative','customers'],'Intermediate':['intermediate','intermediate','customers'],'Not Attempted':['not_attempted','not_attempted','customers'],'Never attempted':['not_attempted','not_attempted','customers'],'Not attempted':['not_attempted','not_attempted','customers'],'Attempted':['attempted','attempted','customers'],'Failed':['failed','failed','customers'],
 'Due Callbacks':['callbacks','callbacks','customers'],'Overdue callbacks':['callbacks','callbacks','customers'],
 'Total orders':['orders','all','orders'],'Pending':[isOrders?'draft':'pending',isOrders?'draft':'pending',isOrders?'orders':'customers'],'Imported':['imported','imported','orders'],'Confirmed revenue':['revenue','confirmed','orders'],'Confirmed Orders':['confirmed','confirmed','orders'],'Confirmed orders':['confirmed','confirmed','orders'],'Confirmed':['confirmed','confirmed','orders'],'Confirmed customers':['confirmed_customers','confirmed','customers'],'Confirm':[isOrders?'confirmed':'confirmed_customers','confirmed',isOrders?'orders':'customers'],'Confirmed Customers':['confirmed_customers','confirmed','customers'],'Orders Created':['orders_created','all','orders'],'Ready to Book':['ready_to_book','ready_to_book','orders'],'Ready to book':['ready_to_book','ready_to_book','orders'],'Booked':['booked155','booked_ever155','orders'],'In transit':['in_transit','in_transit','orders'],'In Transit':['in_transit','in_transit','orders'],'Delivered':['delivered','delivered','orders'],'Delivered Orders':['delivered','delivered','orders'],'Returned':['returned','returned','orders'],'Partial delivery':['partial_delivery','partial_delivery','orders'],'Cancelled':[isOrders?'cancelled':'cancelled_customers','cancelled',isOrders?'orders':'customers'],'Avg Order Value':['avg_order_value','confirmed','orders'],'Sales':['revenue','confirmed','orders'],'Revenue':['revenue','confirmed','orders'],'Purchase Rate':['purchase_rate','buyers','customers'],'Purchase rate':['purchase_rate','buyers','customers']};
 const distribute=async unassign=>{if(!selected.size)throw Error('Select customer checkboxes first.');if(!unassign)return openAssignmentPicker({openForm,client,members,profiles,groups:data?.groups||[],shopId:shop.id,ids:[...selected],onAssign:async details=>{await client.rpc('jf_assign_customers',{target_shop:shop.id,details});await reload()}});return openUnassignmentPicker153({openForm,client,shopId:shop.id,ids:[...selected],onDone:async()=>{selected.clear();invalidateRecordPages(client);await reload()}})};
 if(staff&&permitted('assign'))root.querySelectorAll('[data-original-preview=assignDialog]').forEach(b=>{b.disabled=false;b.onclick=guarded(()=>distribute(false))});
 const summaryRenderTask=(async()=>{if(summaryNeeded)try{
  const summary=unwrap(await summaryTask),kpi155=unwrap(await kpiTask155),previous=null;Object.assign(summary,kpi155);if(!current())return;currentSummary=summary;if(context.panelCounts?.confirmed!=null&&['followups','customers','permanent'].includes(section))summary.confirmed_customers=context.panelCounts.confirmed;if(context.panelCounts?.imported!=null)summary.imported=context.panelCounts.imported;if(['orders','courier'].includes(section)&&context.panelCounts){for(const key of ['confirmed','draft','ready_to_book','booked','in_transit','delivered','returned','partial_delivery','cancelled'])summary[key]=context.panelCounts[key];summary.orders=context.panelCounts.all;}summary.attempted=Math.max(0,Number(summary.customers||0)-Number(summary.not_attempted||0));summary.failed=context.panelCounts?.failed;
  summary.avg_order_value=summary.confirmed?Number(summary.revenue||0)/Number(summary.confirmed):0;
  root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(tile=>{const label=tile.querySelector('.label,.tile-label')?.textContent.replace('↗','').trim();if(label==='Delivery / Return Rate'){const resolved=Number(summary.delivered||0)+Number(summary.returned||0),value=tile.querySelector('strong');if(value)value.textContent=(resolved?100*Number(summary.delivered||0)/resolved:0).toFixed(1)+'% / '+(resolved?100*Number(summary.returned||0)/resolved:0).toFixed(1)+'%'}});
  const chart=root.querySelector('.source-confirmed-chart');if(chart)bindSourceReportChart(chart,summary);
  root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(b=>{const label=b.querySelector('.label,.tile-label')?.textContent.replace('↗','').trim(),m=b.dataset.metric155?({confirmed_customers:['confirmed_customers','confirmed','customers'],orders_created:['orders_created','all','orders'],booked155:['booked155','booked_ever155','orders']})[b.dataset.metric155]:metrics[label];if(!m)return;const [key,status,entity]=m;const value=b.querySelector('strong');if(summary[key]==null||!Number.isFinite(Number(summary[key]))){if(value&&!value.textContent.trim())value.textContent='—';const badge=b.querySelector('.change-badge');if(badge)badge.textContent='—';const foot=b.querySelector('.metric-context');if(foot)foot.textContent='Total unavailable';return}if(value)value.textContent=['revenue','avg_order_value'].includes(key)?'৳'+Number(summary[key]).toLocaleString('en-BD'):key==='purchase_rate'?Number(summary[key]).toFixed(1)+'%':String(summary[key]);const foot=b.querySelector('.metric-context');if(foot)foot.textContent=entity==='orders'?'Selected period · database totals':'Customer activity in selected period · current status';b.disabled=false;b.onclick=guarded(()=>browse(entity,status));});
 rememberMetrics168(root,metricScope168);root.querySelector('[data-summary-error]')?.remove();
 }catch(e){if(!current())return;root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(tile=>{const label=tile.querySelector('.label,.tile-label')?.textContent.replace('↗','').trim();if(!metrics[label]&&label!=='Delivery / Return Rate')return;const value=tile.querySelector('strong');const foot=tile.querySelector('.metric-context');if(foot)foot.textContent='Totals unavailable · refresh to retry';paintMetricTrend(tile,null,null)});let alert=root.querySelector('[data-summary-error]');if(!alert){alert=root.ownerDocument.createElement('div');alert.className='card summary-load-error';alert.dataset.summaryError='';alert.setAttribute('role','alert');const message=root.ownerDocument.createElement('p');alert.append(message);const retry=root.ownerDocument.createElement('button');retry.type='button';retry.textContent='Retry totals';retry.onclick=async()=>{retry.disabled=true;try{await reload()}catch(error){message.textContent=error.message;retry.disabled=false}};alert.append(retry);root.querySelector('.stats')?.before(alert);if(!alert.parentElement)root.prepend(alert)}alert.querySelector('p').textContent='Dashboard totals could not load: '+e.message;notice('Full reporting: '+e.message)}})();

 const previousRenderTask=summaryNeeded&&['dashboard','profit','profitdetail','agentdetail'].includes(section)?(async()=>{await summaryRenderTask;let fin201=null;if(financeTask){try{fin201=unwrap(await financeTask)}catch{}}if(!current())return;await paintComparisons201({root,client,shop,agentId:context.recordFilter?.agent_id||null,reportWindow,metrics,current,getSummary:()=>currentSummary,getFinance:()=>fin201,financeAllowed:Boolean(financeTask),readSummary:args=>cachedReadRpc(client,'jf_workspace_summary',args)});if(current())rememberMetricExtras201(root,metricScope168)})().catch(()=>{}):null;
 let data;try{data=await cachedReadRpc(client,'jf_workspace_tools',{target_shop:shop.id,tool:'load',details:{page:section}})}catch(e){if(current())notice('Some page settings could not load. Refresh to retry.');data={settings:{},layout:{},groups:[]}}if(!current())return;
 const settings=data.settings||{},groups=data.groups||[];let layout=data.layout||{};
 if(section==='followups'&&accountRole==='Agent'&&!context.recordFilter?.workspace_agent){
   // Only display the Trackly-style empty state for the actual Processing queue.
   // A filtered tab that happens to be empty is not proof the Agent has no work.
   const filter=context.recordFilter||{};
   const onProcessing=(!filter.sub171||['processing176','processing188','all'].includes(filter.sub171))
       && (!filter.group171||filter.group171==='assigned')
       && (!filter.status||['all','processing188','processing176'].includes(filter.status))
       && !filter.search;
   if(onProcessing){
     const place=root.querySelector('.original-restored-view')||root;
     const card=root.ownerDocument.createElement('section');
     card.className='card jioflow-pull-card jioflow-agent-empty';
     card.hidden=true;
     card.innerHTML=`<div class="jioflow-agent-empty-inner"><span class="jioflow-agent-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5h17l-1.5 10a2 2 0 0 1-2 1.5H7a2 2 0 0 1-2-1.5l-1.5-10Z"/><path d="m4 8.5 3-4.5h10l3 4.5"/><path d="M9 12.5a3 3 0 0 0 6 0"/></svg></span><h3>You're all caught up</h3><p>No pending orders left. Take more orders from your Admin-approved pools.</p><button type="button" class="primary jioflow-agent-empty-button" data-order-pull disabled>Take More Orders</button><p data-order-pull-message class="small muted" role="status">Checking permission…</p></div>`;
     try{
       // Read the unfiltered Processing queue from the server, not from the active
       // table's visible row count (which may be affected by other filters).
       const queue=await client.rpc('jf_followup_page171',{
         target_shop:shop.id,entity:'customers',page_number:0,
         filters:{group171:'assigned',sub171:'processing176',agent_id:membership?.id||null,_page_size:20}
       });
       if(!current())return;
       if(Number(queue?.total)!==0)return;
       await panelReady;
       if(!current())return;
       const livePanel=root.querySelector('[data-live-record-panel]');
       if(livePanel){livePanel.hidden=true;livePanel.setAttribute('aria-hidden','true');livePanel.insertAdjacentElement('afterend',card)}
       else place.append(card);
       card.hidden=false;
       const message=card.querySelector('[data-order-pull-message]');
       const button=card.querySelector('[data-order-pull]');
       let pullState=null;
       const fetchPullState=async()=>{
         // Every fetch reads the current settings. Never rely on a cached admin grant.
         const cfg=await client.rpc('jf_agent_pull_config',{target_shop:shop.id,target_membership:null,config:null});
         const counts=cfg.enabled?await client.rpc('jf_agent_pull_option_counts',{target_shop:shop.id}):{imported_statuses:[],customer_tags:[]};
         return {cfg,counts,choices:pullChoices(cfg,counts)};
       };
       const showPullState=state=>{
         if(!current())return;
         pullState=state;
         const {cfg,choices}=state;
         button.disabled=!canTakeMoreOrders(cfg,choices);
         if(!cfg.enabled)message.textContent='Admin has not enabled Order Pull.';
         else if(Number(cfg.remaining)<=0)message.textContent='Your daily pull limit has been reached.';
         else if(!choices.length)message.textContent='Admin must approve at least one Imported Status or Customer Tag 1.';
         else if(choices.every(c=>c.disabled))message.textContent='There are no available orders in your approved pools.';
         else message.textContent=`${cfg.used_today} / ${cfg.daily_limit} pulled today · ${cfg.remaining} remaining`;
       };
       showPullState(await fetchPullState());
       if(!current())return;
       // Lightweight configuration refresh; no page reload or layout re-render.
       const cardTimer=setInterval(()=>{
         if(!current()||!card.isConnected){clearInterval(cardTimer);return;}
         // Background refresh only while the tab is visible; the Pull button always re-checks just before taking orders.
         if(card.ownerDocument.hidden)return;
         fetchPullState().then(showPullState).catch(()=>{});
       },60000);
       button.onclick=async()=>{
         if(button.disabled)return;
         button.disabled=true;
         message.textContent='Checking your Admin-approved order pools…';
         try{
           // Always refresh the approved pools just before the action.
           const latest=await fetchPullState();
           if(!current())return;
           showPullState(latest);
           if(!canTakeMoreOrders(latest.cfg,latest.choices))return;
           button.disabled=true;
           message.textContent='Assigning orders from your approved pools…';
           // Agent supplies only shop ID. Server selects approved pool and applies
           // quota, empty-queue check, session grant and atomic assignment.
           const result=await client.rpc('jf_agent_pull_auto',{target_shop:shop.id});
           if(!current())return;
           if(!Number(result?.assigned)){
             message.textContent=result?.message||'No orders are currently available in your approved pools.';
             return;
           }
           message.textContent=`${result.assigned} orders assigned · ${result.remaining} remaining today`;
           invalidateRecordPages(client);
           await reload();
         }catch(error){
           if(current())message.textContent=error.message;
         }finally{
           if(current()){
             try{showPullState(await fetchPullState());}catch(e){button.disabled=true;}
           }
         }
       };
     }catch(error){
       // A failed count check must not conceal the Agent's existing table.
       const livePanel=root.querySelector('[data-live-record-panel]');if(livePanel){livePanel.hidden=false;livePanel.removeAttribute('aria-hidden')}
       card.remove();
       if(current())notice('Unable to verify Processing queue: '+error.message);
     }
   }
 }
loadTagDefinitions(client,shop.id).then(tags=>{settings.tags=tags.filter(t=>t.active).map(t=>t.name)}).catch(()=>{});
 // Repair pre-52 dashboard geometry; keep titles/visibility and all business data.
 if(section==='dashboard'&&layout.dashboard_layout_version!==52){layout={...layout,dashboard_layout_version:52,groups:[],items:Object.fromEntries(Object.entries(layout.items||{}).map(([id,cfg])=>[id,{title:cfg.title,hidden:cfg.hidden}]))};}
 const save=async(tool,details)=>{await run(tool,details);invalidateRecordPages(client);if(tool==='save_layout')layout=details.value;await reload()};
 const agents=members.filter(m=>m.shop_id===shop.id&&m.role==='agent'&&m.status==='active'&&profiles.some(p=>p.id===m.user_id&&p.active));
 const name=id=>profiles.find(p=>p.id===id)?.full_name||'Agent';

 root.querySelectorAll('[data-original-preview=groupForm]').forEach(b=>{if(permitted('users')||accountRole==='Admin'){b.disabled=false;b.onclick=guarded(()=>groupForm())}});
 const groupForm=g=>openGroupPicker169({openForm,group:g,groups,agents,profiles,onSave:details=>save('save_group',details)});
 if(['team','agents','accounts'].includes(section)&&staff)patchAgentPullCards221(root,client,shop.id);
 if(section==='team'&&staff)bindGroupCards178({root,client,shopId:shop.id,openForm,onLoaded:items=>groups.splice(0,groups.length,...items),onEdit:g=>groupForm(g),onRemove:g=>openForm('Delete group','<p>Delete this group? Customer assignments stay unchanged.</p>',()=>save('delete_group',{id:g.id})),onReport:g=>navigate('agentreports',{group_id:g.id,...reportWindow}),canManage:permitted('users')||accountRole==='Admin'});
 const layoutItems=()=>{const counts={};return [...root.querySelectorAll('.original-restored-view > *, .original-restored-view .card, .stats > .card, .order-workbench > section, .order-workbench-panels > section, [data-tools-layout-id]')].filter(el=>!el.matches('script,style,.original-header-actions,.jf-layout-row,.slot-layout-controls')&&!el.closest('[data-workspace-tools]')).map(el=>{const title=el.dataset.toolsOriginalTitle||el.dataset.layoutTitle||el.querySelector('.label,.tile-label,h2,h3')?.textContent?.trim()||'Section';el.dataset.toolsOriginalTitle=title;const base=title.toLowerCase().replace(/[^a-z0-9]+/g,'-');const i=counts[base]||0;counts[base]=i+1;const id=el.dataset.toolsLayoutId||base+'-'+i;el.dataset.toolsLayoutId=id;return {id,title,el}}).filter(item=>editableLayoutElements([item.el]).length)};
 const applyLayout=()=>{if(accountRole==='Agent'&&section==='dashboard'){simplifyAgentDashboard118(root);return}const container=root.querySelector('.original-restored-view');if(container){container.querySelectorAll('[data-user-widget]').forEach(n=>n.remove());for(const w of layout.widgets||[]){const div=document.createElement('section');div.className='card section-gap';div.dataset.userWidget='';div.innerHTML=`<h3>${esc(w.title)}</h3><p style="white-space:pre-wrap">${esc(w.text)}</p>`;container.append(div)}container.classList.toggle('layout-compact',layout.density==='compact')}const items=layoutItems();for(const item of items){const cfg=layout.items?.[item.id]||{};item.el.hidden=cfg.hidden===true;for(const prop of ['width','minHeight'])if(/^\d+(\.\d+)?px$/.test(cfg[prop]||''))item.el.style[prop]=cfg[prop];item.el.style.maxWidth='100%';if(cfg.title){const h=item.el.querySelector('.label,.tile-label,h2,h3');if(h)h.textContent=cfg.title}if(cfg.order!==undefined)item.el.style.order=String(cfg.order)}applySlotLayout({root,items,layout});if(section==='dashboard')repairDashboardMetricRows(root);
 if(section==='dashboard'&&layout.row_layout_version!==56){
  const view=root.querySelector('.original-restored-view'),summary=view?.querySelector('.stats.dashboard-metrics')||view?.querySelector('.stats');
  if(summary){summary.classList.add('dashboard-metrics');view.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(tile=>{if(tile.closest('.dashboard-panels,.performers-section'))return;summary.append(tile)});view.querySelectorAll('.dashboard-actions,.stats').forEach(group=>{if(group!==summary&&!group.children.length)group.remove()})}
 }
 if(layout.title){const heading=document.querySelector('#view>.heading h1,.topbar h1,.workspace-header h1');if(heading)heading.textContent=layout.title}};
 const editLayoutProperties=()=>{const items=layoutItems();openForm('Edit page layout',field('Page title','title',layout.title||'','maxlength="120"')+`<label class="field">Spacing<select name="density"><option value="comfortable">Comfortable</option><option value="compact" ${layout.density==='compact'?'selected':''}>Compact</option></select></label><p>Change titles, order or hide a section. Hiding a widget does not delete business records.</p>${items.map((item,i)=>{const cfg=layout.items?.[item.id]||{};return `<section class="card section-gap"><strong>${esc(item.title)}</strong>${field('Title','title_'+i,cfg.title||item.title,'maxlength="120"')}${field('Order','order_'+i,cfg.order??i,'type="number" min="0" step="1"')}<label><input type="checkbox" name="hide_${i}" ${cfg.hidden?'checked':''}> Hide / remove from this page</label></section>`}).join('')}${(layout.widgets||[]).map((w,i)=>`<label><input type="checkbox" name="delete_widget_${i}"> Delete custom widget: ${esc(w.title)}</label>`).join('')}`,async f=>{layout={...layout,title:String(f.get('title')||''),density:f.get('density'),items:Object.fromEntries(items.map((item,i)=>[item.id,{...(layout.items?.[item.id]||{}),title:String(f.get('title_'+i)||''),order:Number(f.get('order_'+i)),hidden:f.has('hide_'+i)}])),widgets:(layout.widgets||[]).filter((_,i)=>!f.has('delete_widget_'+i))};await save('save_layout',{page:section,value:layout})})};
 let slotEditor=null;
 const editLayout=()=>{if(slotEditor)return;slotEditor=startSlotLayout({root,items:layoutItems().filter(i=>!i.el.matches('p,details')||i.el.querySelector('.card')),layout,onSave:async value=>{await save('save_layout',{page:section,value});slotEditor=null},onCancel:()=>{slotEditor=null;reload()},onProperties:()=>{slotEditor=null;editLayoutProperties()}})};
 let pageMenu=()=>{};
 const addWidget=()=>openForm('Add widget',field('Widget title','title','','required maxlength="120"')+`<label class="field">Text / instructions<textarea name="text" required maxlength="5000"></textarea></label>`,f=>save('save_layout',{page:section,value:{...layout,widgets:[...(layout.widgets||[]),{title:f.get('title'),text:f.get('text')}]}}));


 const customerOrders=async r=>{let offset=0;const d=openForm('Customer orders & imported history',`<p><strong>${esc(r.full_name)}</strong> · ${esc(r.phone)}</p><div data-customer-orders></div><button type="button" data-customer-more>Load more history</button>`,async()=>{});d.querySelector('[type=submit]')?.remove();const target=d.querySelector('[data-customer-orders]');const load=async()=>{try{const [live,history]=await Promise.all([run('customer_orders',{customer_id:r.id,offset}),client.query('jf_order_history','select=*&shop_id=eq.'+shop.id+'&customer_id=eq.'+r.id+'&order=updated_at.desc&limit=50&offset='+offset)]);if(!d.isConnected)return;target.insertAdjacentHTML('beforeend',`<div class="table-wrap"><table><thead><tr><th>Order</th><th>Products / status</th><th>Amount</th></tr></thead><tbody>${live.map(o=>`<tr><td>${esc(o.order_number)}</td><td>${esc(o.status)}</td><td>${esc(o.total)}</td></tr>`).join('')}${history.map(o=>`<tr><td>${esc(o.external_id)}<small>Imported history</small></td><td>${esc(o.details.products)}<small>${esc(o.details.status)}</small></td><td>${esc(o.details.total)}</td></tr>`).join('')}</tbody></table></div>`);if(!live.length&&!history.length&&offset===0)target.textContent='No orders found for this customer.';d.querySelector('[data-customer-more]').disabled=live.length<50&&history.length<50;offset+=50}catch(e){target.textContent=e.message}};d.querySelector('[data-customer-more]').onclick=load;await load()};
 root.querySelectorAll('[data-original-live="showCustomer"]').forEach(b=>{const r=records.customers?.find(r=>r.id===b.dataset.originalId),row=b.closest('tr');if(!r||!row||row.querySelector('[data-customer-orders-button]'))return;const button=document.createElement('button');button.type='button';button.dataset.customerOrdersButton='';button.textContent='Orders & history';button.onclick=guarded(()=>customerOrders(r));row.lastElementChild?.append(button)});
 const labelForm=r=>openForm('Customer labels & tags',`<p>${esc(r.full_name)}</p><label class="field">Workflow label<select name="label"><option value="">None</option>${[...new Set([...(settings.statuses||[]),r.workflow_label].filter(Boolean))].map(t=>`<option ${t===r.workflow_label?'selected':''}>${esc(t)}</option>`).join('')}</select></label><label class="field">Tag / return reason<select name="tag"><option value="">None</option>${[...new Set([...(settings.tags||[]),r.unassignment_tag].filter(Boolean))].map(t=>`<option ${t===r.unassignment_tag?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`,f=>save('customer_labels',{customer_id:r.id,label:f.get('label'),tag:f.get('tag')}));
 if(permitted('assign'))root.querySelectorAll('[data-original-live="showCustomer"]').forEach(b=>{const r=records.customers?.find(r=>r.id===b.dataset.originalId);if(!r||b.closest('tr')?.querySelector('[data-customer-label]'))return;const edit=document.createElement('button');edit.type='button';edit.dataset.customerLabel='';edit.textContent='Labels & tags';edit.onclick=()=>labelForm(r);b.closest('tr')?.lastElementChild?.append(edit)});

 if(['dashboard','profit','profitdetail','agentreports','orders'].includes(section)&&permitted('profit'))try{const finance=unwrap(await financeTask);financeCache=finance;if(!current())return;root.querySelectorAll('.metric-tile,.insight-tile').forEach(b=>{const label=b.querySelector('.label,.tile-label')?.textContent.replace('↗','').trim();const key={Revenue:'revenue',Profit:'profit','Net profit':'profit','Product cost':'product_cost','Courier COD Pending':'cod_pending'}[label];if(!key)return;const value=b.querySelector('strong');if(value)value.textContent='৳'+Number(finance[key]??0).toLocaleString('en-BD');const foot=b.querySelector('.metric-context');if(foot)foot.textContent=key==='cod_pending'?'Selected period · delivered COD minus receipts':'Selected period · products with recorded cost';b.onclick=guarded(()=>key==='cod_pending'?navigate('courier',{entity:'orders',status:'delivered'}):navigate('profit',{entity:'orders',status:'confirmed'}))});rememberMetrics168(root,metricScope168)}catch(e){notice('Finance totals: '+e.message)}
 if(['dashboard','agentreports','agentdetail'].includes(section)&&staff)try{
  const totals=unwrap(await agentTask);reportTotals=totals;if(!current())return;
  const openAgent=id=>navigate('agentreports',{entity:'customers',status:'all',agent_id:id});
  root.querySelectorAll('[data-original-action]').forEach(b=>{let action;try{action=JSON.parse(b.dataset.originalAction)}catch{return}if(action.name==='openAgentReport'||action.name==='openAgentMetric')b.onclick=guarded(()=>action.name==='openAgentReport'?openAgent(action.args[0]):browse(action.args[2]||'customers',({'Overdue':'callbacks','Not attempted':'not_attempted'}[action.args[1]]||String(action.args[1]).toLowerCase().replaceAll(' ','_')),action.args[0]))});
  const agentList=root.querySelector('[data-layout-title="Agent report list"]');if(agentList){agentList.innerHTML='<h2>Agent reports</h2><p>All accessible business records · all time</p><div class="table-wrap"><table><thead><tr><th>Agent</th><th>Assigned</th><th>Completed</th><th>Pending</th><th>Confirmed</th><th>Delivered</th><th>Returned</th><th>Sales value</th><th></th></tr></thead><tbody>'+agents.map(m=>{const t=totals.find(t=>t.id===m.id)||{};return `<tr><td>${esc(name(m.user_id))}</td>${['assigned','completed','pending','confirmed','delivered','returned'].map(k=>`<td>${Number(t[k]||0)}</td>`).join('')}<td>৳${Number(t.revenue||0).toLocaleString('en-BD')}</td><td><button data-full-agent="${esc(m.id)}">Full report</button></td></tr>`}).join('')+'</tbody></table></div>';agentList.querySelectorAll('[data-full-agent]').forEach(b=>b.onclick=guarded(()=>openAgent(b.dataset.fullAgent)))}
  const performers=root.querySelector('.performer-grid');if(performers){performers.innerHTML=totals.filter(t=>t.id&&agents.some(m=>m.id===t.id)).sort((a,b)=>b.confirmed-a.confirmed).slice(0,5).map((t,i)=>`<button type="button" class="performer-card compact-performer" data-full-agent="${esc(t.id)}"><div class="performer-person"><span class="rank-medal">#${i+1}</span><h3>${esc(name(agents.find(m=>m.id===t.id).user_id))}</h3></div><div class="performer-main"><div><small>Confirmed</small><strong>${t.confirmed}</strong></div><div><small>Sales value</small><strong>৳${Number(t.revenue).toLocaleString('en-BD')}</strong></div></div><p>${t.completed} completed · ${t.delivered} delivered · ${t.returned} returned</p><p>Purchase rate: ${Number(t.purchase_rate||0).toFixed(1)}%</p>${permitted('profit')?`<p>Net profit: ${'৳'+Number(financeCache?.agents?.[t.id]??0).toLocaleString('en-BD')}</p>`:''}<small>All-time business records · Full report ↗</small></button>`).join('')||'<p>No Agent performance records yet.</p>';performers.querySelectorAll('[data-full-agent]').forEach(b=>b.onclick=guarded(()=>openAgent(b.dataset.fullAgent)))}
 }catch(e){notice('Agent totals: '+e.message)}

 const entity=section==='products'?'product':['orders','courier','profit','profitdetail'].includes(section)?'order':'customer';
 const recordId=button=>{const id=button?.dataset.originalId;if(entity==='order')return records.orders?.find(o=>o.id===id||o.order_number===id)?.id;return id};
 const rows=[...root.querySelectorAll('table tbody tr')];for(const row of rows){const action=row.querySelector(entity==='product'?'[data-original-live="productForm"]':entity==='order'?'[data-original-preview="showOrder"]':'[data-original-live="showCustomer"]');const id=recordId(action);if(!id)continue;row.querySelectorAll('input[type=checkbox]').forEach(c=>c.remove());let box=row.querySelector('[data-tools-select]');if(box)box.remove();box=document.createElement('input');box.type='checkbox';box.dataset.toolsSelect=id;box.setAttribute('aria-label','Select record');box.onchange=()=>{box.checked?selected.add(id):selected.delete(id);const count=root.querySelector('#selection-count');if(count)count.textContent=selected.size+' selected'};row.querySelector('td')?.prepend(box)}
 root.querySelectorAll('thead input[type=checkbox]').forEach(box=>{box.disabled=false;box.removeAttribute('title');box.onchange=()=>root.querySelectorAll('[data-tools-select]').forEach(c=>{c.checked=box.checked;c.onchange()})});

 const productBulk=action=>{if(!selected.size)throw Error('Select product checkboxes first.');openForm('Update selected products',`<p>${esc(action)} ${selected.size} products?</p>`,()=>save('products',{ids:[...selected],action}))};
 const finance=financeAction=async id=>{let order=records.orders?.find(o=>o.id===id||o.order_number===id);if(!order)order=(await client.query('jf_orders','select=*&shop_id=eq.'+shop.id+'&id=eq.'+encodeURIComponent(id)+'&limit=1'))?.[0];if(!order)throw Error('Order unavailable. Refresh and try again.');const old=(await client.query('jf_order_finance','select=*&shop_id=eq.'+shop.id+'&order_id=eq.'+order.id+'&limit=1'))?.[0]||{};if(!current())return;const keys=['product_cost','courier_charge','cod_fee','packaging_cost','return_cost','other_cost','cod_expected','cod_received'];openForm('Edit order costs & COD',`<p>${esc(order.order_number)} · amounts in BDT. COD receipts are a manual ledger.</p>`+keys.map(k=>field(k.replaceAll('_',' '),k,old[k]??'','type="number" min="0" step="0.01" required')).join(''),f=>save('save_finance',{order_id:order.id,...Object.fromEntries(f)}))};
 // The retained design contains local-only legacy handlers. Explicitly connect supported ones.
 root.querySelectorAll('[data-workspace-action]').forEach(b=>{const action=b.dataset.workspaceAction;let fn;
 if(action==='productCSVDialog()'&&permitted('products'))fn=productImport;
 else if(/^(startLayoutEdit|layoutSections|editPageTitle|layoutSettings)\(\)$/.test(action)&&permitted('settings'))fn=editLayout;
 else if(action==='addWidgetDialog()'&&permitted('settings'))fn=addWidget;
 else if(action==='resetPageLayout()'&&permitted('settings'))fn=()=>openForm('Reset layout','<p>Restore this page layout for your account?</p>',()=>save('save_layout',{page:section,value:{}}));
 else if(action==='togglePageMenu(event)'&&staff)fn=()=>pageMenu();
 else if(action==='pullOrders()'&&accountRole==='Agent'&&membership?.permissions?.pull)fn=async()=>{const r=await run('pull');await reload();notice(`${r.count} customers assigned.`)};
 else if(action==='assignDialog()'&&permitted('assign')&&staff)fn=()=>distribute(false);
 else if(action==='unassignDialog()'&&permitted('assign')&&staff)fn=()=>distribute(true);
 else if(/^financeForm\('[^']+'\)$/.test(action)&&permitted('profit'))fn=()=>finance(action.match(/'([^']+)'/)[1]);
 else if(action==='groupForm()'&&(permitted('users')||accountRole==='Admin'))fn=()=>groupForm();
 else if(action==='agentForm()'&&permitted('users'))fn=()=>navigate('accounts',{add_role:'agent'});
 else if(/^bulkProduct(?:Status)?\(/.test(action)&&permitted('products'))fn=()=>productBulk(action.includes('false')?'deactivate':'activate');
 else if(/^archiveProduct\('[^']+'\)$/.test(action)&&permitted('products'))fn=()=>openForm('Archive product','<p>Remove this product from active lists? Historical orders are preserved.</p>',()=>save('products',{ids:[action.match(/'([^']+)'/)[1]],action:'archive'}));
 else if(/^toggleProduct\('[^']+','featured'\)$/.test(action)&&permitted('products'))fn=()=>{const id=action.match(/'([^']+)'/)[1],p=records.products?.find(p=>p.id===id);return save('products',{ids:[id],action:p?.featured?'unfeature':'feature'})};
 if(fn){b.disabled=false;b.title='';b.onclick=guarded(fn)}});
 root.querySelector('[data-workspace-tools]')?.remove();const toolbar=document.createElement('section');toolbar.className='card section-gap';toolbar.dataset.workspaceTools='';
 toolbar.innerHTML=`<div class="row between"><div class="row">${['dashboard','customers','followups','permanent','orders','courier','profit','profitdetail','agentreports'].includes(section)?'<button data-tools-browse>Browse all records</button>':''}${permitted('settings')&&root.querySelector('.original-restored-view')?'<button data-tools-layout>Edit layout</button><button data-tools-widget>Add widget</button>':''}${(permitted('users')||accountRole==='Admin')?'<button data-tools-groups>Groups</button>':''}${['customers','followups','permanent'].includes(section)&&permitted('assign')&&staff?'<button data-tools-assign>Assign selected</button><button data-tools-unassign>Unassign selected</button>':''}${entity==='product'&&permitted('products')?'<button data-tools-active>Activate selected</button><button data-tools-inactive>Deactivate selected</button><button data-tools-archive>Archive selected</button>':''}</div></div>`;
 toolbar.hidden=true;if(toolbar.querySelector('button'))root.prepend(toolbar);
 if(staff&&permitted('assign'))root.querySelectorAll('[data-original-preview=assignDialog]').forEach(b=>{b.disabled=false;b.onclick=guarded(()=>distribute(false))});
 const wire=(selector,fn)=>toolbar.querySelector(selector)?.addEventListener('click',guarded(fn));wire('[data-tools-browse]',()=>browse(isOrders?'orders':'customers'));wire('[data-tools-layout]',editLayout);wire('[data-tools-widget]',addWidget);wire('[data-tools-assign]',()=>distribute(false));wire('[data-tools-unassign]',()=>distribute(true));wire('[data-tools-active]',()=>productBulk('activate'));wire('[data-tools-inactive]',()=>productBulk('deactivate'));wire('[data-tools-archive]',()=>productBulk('archive'));
 wire('[data-tools-groups]',()=>{const d=openForm('Agent groups',`<button type="button" data-new-group>Create group</button>${groups.map(g=>`<div class="setting-tags"><strong>${esc(g.name)}</strong><span>${g.members?.length||0} members</span><button type="button" data-edit-group="${esc(g.id)}">Edit</button><button type="button" data-delete-group="${esc(g.id)}">Delete</button></div>`).join('')||'<p>No groups yet.</p>'}`,async()=>{});d.querySelector('[data-new-group]').onclick=()=>{d.close();groupForm()};d.querySelectorAll('[data-edit-group]').forEach(b=>b.onclick=()=>{d.close();groupForm(groups.find(g=>g.id===b.dataset.editGroup))});d.querySelectorAll('[data-delete-group]').forEach(b=>b.onclick=()=>{d.close();openForm('Delete group','<p>Delete this group? Customer assignments stay unchanged.</p>',()=>save('delete_group',{id:b.dataset.deleteGroup}))})});
 pageMenu=()=>{const buttons=[...toolbar.querySelectorAll('button')];const d=openPageOptions(document.getElementById('workspace-page-options'),`<div class="page-options-list">${buttons.map((b,i)=>`<button type="button" data-page-command="${i}">${esc(b.textContent)}</button>`).join('')}${permitted('settings')&&root.querySelector('.original-restored-view')?'<button type="button" data-page-properties>Titles & visibility</button><button type="button" data-page-reset>Reset layout</button>':''}</div>`);d.querySelector('[type=submit]')?.remove();d.querySelectorAll('[data-page-command]').forEach(b=>b.onclick=()=>{d.close();buttons[Number(b.dataset.pageCommand)].click()});d.querySelector('[data-page-properties]')?.addEventListener('click',()=>{d.close();editLayoutProperties()});d.querySelector('[data-page-reset]')?.addEventListener('click',()=>{d.close();openForm('Reset layout','<p>Restore the default layout for this page?</p>',()=>save('save_layout',{page:section,value:{}}))})};
 let menu=document.getElementById('workspace-page-options');if(!menu&&(staff||context.supervisorCanLayout||permitted('settings')||permitted('users'))){menu=root.ownerDocument.createElement('button');menu.id='workspace-page-options';menu.type='button';menu.className='icon page-options-trigger';menu.textContent='⋯';menu.setAttribute('aria-label','Page options');const header=root.closest('main')?.querySelector('.heading .row');(header||root).append(menu)}if(menu&&(staff||context.supervisorCanLayout||permitted('settings')||permitted('users'))){menu.hidden=false;menu.onclick=pageMenu}
 root.querySelectorAll('[data-workspace-action="togglePageMenu(event)"]').forEach(b=>{if(menu&&b!==menu)b.remove()});
 const globalNew=root.closest('main')?.querySelector('.heading [data-section="new"]');root.querySelectorAll('.original-header-actions [data-original-nav="new"]').forEach(b=>b.remove());
 if(section==='settings'){
  const container=root.querySelector('.original-restored-view');if(container){container.innerHTML=`<section class="card"><h2>Account Details</h2><p>${esc(shop.name)}</p><div class="detail-kv"><div><small>Full name</small><strong>${esc(profile.full_name)}</strong></div><div><small>Email</small><strong>${esc(profile.email||'—')}</strong></div><div><small>Role</small><strong>${esc(accountRole)}</strong></div></div><div class="row"><button data-tools-profile>My profile & password</button><button data-tools-shop>Business details</button></div></section><section class="card section-gap"><h2>Order Money & Workflow</h2><p>Saved separately for this business.</p><button data-tools-settings ${permitted('settings')?'':'disabled'}>Edit settings</button><div class="detail-kv"><div><small>Inside Dhaka</small><strong>${esc(settings.inside??60)}</strong></div><div><small>Outside Dhaka</small><strong>${esc(settings.outside??120)}</strong></div><div><small>Customers per Agent pull</small><strong>${esc(settings.pull_count??20)}</strong></div></div></section><section class="card section-gap"><h2>Page layouts</h2><p>Use Edit layout on a page to manage its widgets. Each account and shop has a separate saved layout.</p></section>`;
  container.querySelector('[data-tools-profile]').onclick=()=>navigate('profile');container.querySelector('[data-tools-shop]').onclick=()=>navigate('shop');container.querySelector('[data-tools-settings]').onclick=()=>openForm('Edit business settings',field('Inside Dhaka delivery charge','inside',settings.inside??60,'type="number" min="0" required')+field('Outside Dhaka delivery charge','outside',settings.outside??120,'type="number" min="0" required')+field('Customers per Agent pull','pull_count',settings.pull_count??20,'type="number" min="1" max="1000" required')+lines('Pull sources · leave empty for all','pull_sources',settings.pull_sources||[])+lines('Order sources','sources',settings.sources||['website','facebook','whatsapp','manual'])+`<label class="field">Return follow-up policy<select name="return_policy"><option value="same">Previous Agent</option><option value="unassigned" ${settings.return_policy==='unassigned'?'selected':''}>Unassigned</option></select></label>`,f=>save('save_settings',{value:{inside:Number(f.get('inside')),outside:Number(f.get('outside')),pull_count:Number(f.get('pull_count')),pull_sources:String(f.get('pull_sources')||'').split('\n').map(x=>x.trim()).filter(Boolean),sources:String(f.get('sources')||'').split('\n').map(x=>x.trim()).filter(Boolean),return_policy:f.get('return_policy')}}));
  }
 }
 if(section==='new'){const source=root.querySelector('#order-source');if(source){for(const value of settings.sources||[]){if(![...source.options].some(o=>o.value===value)){const option=document.createElement('option');option.value=value;option.textContent=value;source.append(option)}}}}
 root.querySelectorAll('[data-original-action]').forEach(b=>{let action;try{action=JSON.parse(b.dataset.originalAction)}catch{return}const target=recordTarget(action,section);if(target)b.onclick=()=>navigate(target.section,{...(target.section==='agentreports'&&context.recordFilter?.agent_id?{agent_id:context.recordFilter.agent_id}:{}),...target.filters,...(target.filters.entity==='orders'?reportWindow:{})})});
 root.querySelectorAll('[data-original-summary]').forEach(b=>{const label=b.dataset.originalSummary,metric=metrics[label];b.onclick=()=>metric?browse(metric[2],metric[1]):navigate(section==='profit'?'profit':'orders',{entity:'orders',status:'all'})});
 if(context.recordFilter?.agent_id&&section==='agentreports'){const m=members.find(m=>m.id===context.recordFilter.agent_id);const heading=root.querySelector('[data-layout-title="Agent report list"] h2');if(heading)heading.textContent=(m?name(m.user_id):'Agent')+' · Detailed report';}
 if(context.recordFilter?.agent_id&&section==='agentreports'){
  const id=context.recordFilter.agent_id,m=members.find(m=>m.id===id),t=reportTotals?.find(t=>t.id===id)||{},container=root.querySelector('.original-restored-view')||root;
  root.querySelectorAll('.insight-grid,[data-layout-title="Agent report list"]').forEach(el=>el.hidden=true);
  let summary=root.querySelector('.stats');if(!summary){summary=document.createElement('div');summary.className='stats section-overview';container.prepend(summary)}
  summary.innerHTML=[['Confirmed','confirmed','orders'],['Completed','completed','customers'],['Assigned','assigned','customers'],['Pending','pending','customers'],['Delivered','delivered','orders'],['Returned','returned','orders']].map(([label,key,entity])=>`<button type="button" class="card insight-tile" data-person-filter="${key}" data-person-entity="${entity}"><span class="tile-label">${label}</span><strong>${Number(t[key]||0)}</strong><small>All-time Agent records</small></button>`).join('');summary.querySelectorAll('[data-person-filter]').forEach(b=>b.onclick=()=>navigate('agentreports',{entity:b.dataset.personEntity,status:b.dataset.personFilter,agent_id:id}));
  const banner=document.createElement('section');banner.className='card section-gap';banner.innerHTML=`<div class="row between"><div><h2>${esc(m?name(m.user_id):'Agent')} · Detailed report</h2><p>Sales value: ৳${Number(t.revenue||0).toLocaleString('en-BD')} · Purchase rate: ${Number(t.purchase_rate||0).toFixed(1)}%</p></div><button type="button" data-all-agent-reports>All Agent reports</button></div><div class="row"><button type="button" data-person-customers>Customers</button><button type="button" data-person-orders>Orders</button></div>`;container.prepend(banner);banner.querySelector('[data-all-agent-reports]').onclick=()=>navigate('agentreports');banner.querySelector('[data-person-customers]').onclick=()=>navigate('agentreports',{entity:'customers',status:'all',agent_id:id});banner.querySelector('[data-person-orders]').onclick=()=>navigate('agentreports',{entity:'orders',status:'all',agent_id:id});
 }
 applyLayout();if(accountRole!=='Agent'||section!=='dashboard')arrangeDashboardCards156(root);delete root.dataset.layoutPending155;
 await Promise.all([panelReady,summaryRenderTask]);if(!current())return;
 const heroController=bindPerformerHero({root,context,client,openForm,settings,canEdit:permitted('settings'),isCurrent:current});
 if(section==='settings'&&permitted('settings'))bindEditableFilterLabels({root,client,shop,openForm,onError:notice});
 if(section==='settings'&&permitted('settings')){const host=root.querySelector('.original-restored-view')||root;const heroCard=root.ownerDocument.createElement('section');heroCard.className='card section-gap';heroCard.innerHTML='<div class="row between"><div><h2>Top Performer Celebrations</h2><p>Daily and Monthly awards, shown at your chosen Bangladesh time.</p></div><button type="button" data-edit-hero-schedule>Edit schedule</button></div>';host.append(heroCard);heroCard.querySelector('button').onclick=()=>heroController.edit();bindFollowupSectionSettings174({root,client,shop,openForm,onError:notice});const layoutHelp=[...host.querySelectorAll(':scope > .card')].find(c=>c.querySelector('h2')?.textContent==='Page layouts');if(layoutHelp){layoutHelp.querySelector('p').textContent='Use ⋯ → Edit layout on a page. Drag within a row, use arrows to move between rows, and hide boxes without deleting records.';host.append(layoutHelp)}}
}


export function ensureDashboardCards155(root,section){if(section!=='dashboard')return;
 if(!['dashboard','followups','customers','permanent'].includes(section))return;
 let group=root.querySelector('.stats');if(!group)return;
 const all=[...root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile')];
 let confirm=all.find(el=>/^confirm(?:ed(?: customers| orders)?)?$/i.test(el.querySelector('.label,.tile-label')?.textContent.trim()||''));
 const card=(label,key)=>{const el=root.ownerDocument.createElement('button');el.type='button';el.className='card insight-tile metric-tile';el.dataset.toolsLayoutId=key+'-0';el.innerHTML='<span class="tile-label">'+label+'</span><div class="metric-balanced"><strong>—</strong><span class="metric-icon" aria-hidden="true">↗</span></div><small class="metric-context">Updating totals…</small>';group.append(el);return el};
 if(!confirm)confirm=card('Confirmed Customers','confirmed-customers155');
 const label=confirm.querySelector('.label,.tile-label');confirm.dataset.toolsOriginalTitle||=label.textContent;label.textContent='Confirm';confirm.dataset.metric155='confirmed_customers';delete confirm.dataset.orderKpi121;
 let created=all.find(el=>el.dataset.metric155==='orders_created'||/^(Orders Created|Total orders|All orders)$/i.test(el.querySelector('.label,.tile-label')?.textContent.trim()||''));if(!created)created=card('Orders Created','orders-created155');created.remove();const createdLabel155=created.querySelector('.label,.tile-label');created.dataset.toolsOriginalTitle||=createdLabel155.textContent;createdLabel155.textContent='Orders Created';created.dataset.metric155='orders_created';
 let booked=all.find(el=>el.querySelector('.label,.tile-label')?.textContent.trim()==='Booked');if(!booked)booked=card('Booked','booked155');booked.dataset.metric155='booked155';
}

// One metric sequence for every role; only existing, permitted cards are moved.
export function arrangeDashboardCards156(root){
 const selector='.metric-tile,.insight-tile,.overview-tile';
 const title=el=>(el.dataset.metric155==='confirmed_customers'?'confirmed customers':el.dataset.metric155==='orders_created'?'orders created':el.dataset.toolsOriginalTitle||el.querySelector('.label,.tile-label')?.textContent||'').replace('↗','').trim().toLowerCase();
 const ranks={'confirmed customers':0,'confirmed orders':0,'confirmed':0,'completed':1,'orders created':2,'total orders':2,'all orders':2,'revenue':4,'confirmed revenue':4,'sales':4,'profit':3,'net profit':3,'purchase rate':5,'assigned':6,'unassigned':7,'pending follow-up':8,'pending followup':8};
 const cards=[...root.querySelectorAll(selector)];
 for(const el of cards){if(['profit','net profit'].includes(title(el))){el.classList.remove('metric-dark','profit-brand');el.classList.add('profit-normal158')}if(['revenue','confirmed revenue','sales'].includes(title(el)))el.classList.add('revenue-dark156','metric-dark');}
 const groups=new Map();for(const el of cards){let parent=el.parentElement;if(parent?.classList.contains('jf-layout-row'))parent=parent.parentElement;if(!parent)continue;if(!groups.has(parent))groups.set(parent,[]);groups.get(parent).push(el)}
 for(const [parent,items]of groups){if(items.length<2)continue;const sorted=items.map((el,i)=>({el,i,rank:ranks[title(el)]??100})).sort((a,b)=>a.rank-b.rank||a.i-b.i);
 // Keep row geometry and hidden state; replace card positions without rebuilding nodes.
 const slots=items.map(el=>{const mark=root.ownerDocument.createComment('metric position');el.parentElement.insertBefore(mark,el);return mark});
 sorted.forEach(({el},i)=>{el.style.order='';slots[i].parentElement.insertBefore(el,slots[i]);slots[i].remove()});
 }
}

export function openGroupPicker169({openForm,group,groups=[],agents=[],profiles=[],onSave}){
 const occupied=new Set(groups.filter(g=>g.id!==group?.id).flatMap(g=>g.members||[]));
 const active=agents.map(m=>({id:m.id,profile:profiles.find(p=>p.id===m.user_id)})).filter(m=>m.profile?.active!==false&&!occupied.has(m.id));
 const allowed=new Set(active.map(m=>m.id));
 const dialog=openForm(group?'Edit group':'Create group',`<section class="group-picker169">
 <p class="group-intro169">Choose the Agents who will belong to this group.</p>
 <label class="field">Group name<input name="name" required maxlength="120" autocomplete="off" placeholder="Enter group name" value="${esc(group?.name||'')}"></label>
 <div class="group-heading169"><strong>Group members</strong><span data-group-count169 aria-live="polite">0 selected</span></div>
 <label class="group-search169"><span class="sr-only">Search Agents</span><input type="search" data-group-search169 placeholder="Search name, email or Jio ID" autocomplete="off" aria-label="Search Agents"></label>
 <div class="group-actions169"><button type="button" data-group-select169>Select visible</button><button type="button" data-group-clear169>Clear selection</button></div>
 <div class="group-members169">${active.map(m=>`<label class="group-member169" data-group-row169 data-search169="${esc([m.profile?.full_name,m.profile?.email,m.profile?.user_code].filter(Boolean).join(' ').toLowerCase())}"><input type="checkbox" name="members" value="${esc(m.id)}" ${group?.members?.includes(m.id)?'checked':''}><span class="group-avatar169" aria-hidden="true">${esc((m.profile?.full_name||'A').slice(0,1).toUpperCase())}</span><span class="group-person169"><strong>${esc(m.profile?.full_name||'Agent')}</strong><small>${esc(m.profile?.email||m.profile?.user_code||'Agent')}</small></span></label>`).join('')}</div>
 <p class="group-empty169" data-group-empty169 hidden>No Agents match your search.</p>
 ${active.length?'':'<p class="group-empty169">No active Agents are available in this business.</p>'}
 <p class="group-help169">Select at least one Agent to save this group.</p></section>`,async form=>{
 const name=String(form.get('name')||'').trim(),members=[...new Set(form.getAll('members'))];
 if(!name)throw Error('Enter a group name.');if(groups.some(g=>g.active!==false&&g.id!==group?.id&&String(g.name).trim().toLowerCase()===name.toLowerCase()))throw Error('A group with this name already exists. Edit that group or choose another name.');if(!members.length)throw Error('Select at least one Agent.');if(members.some(id=>!allowed.has(id)))throw Error('Choose active Agents in this business.');
 try{await onSave({id:group?.id||null,name,members})}catch(error){if(/another group|jf_one_group_member195/i.test(error.message))throw Error('This Agent already belongs to another group. Refresh and choose another Agent.');if(error.code==='23505'||String(error.message).includes('jf_groups_shop_id_name_key'))throw Error('A group with this name already exists. Edit that group or choose another name.');throw error}
 });
 dialog.classList.add('group-dialog169');const rows=[...dialog.querySelectorAll('[data-group-row169]')],boxes=[...dialog.querySelectorAll('[name=members]')],save=dialog.querySelector('[type=submit]'),input=dialog.querySelector('[name=name]');
 for(const box of boxes)box.checked=!!group?.members?.includes(box.value);if(save)save.textContent=group?'Save changes':'Create group';
 const sync=()=>{const selected=boxes.filter(b=>b.checked).length;dialog.querySelector('[data-group-count169]').textContent=selected+' of '+active.length+' selected';for(const row of rows)row.classList.toggle('is-selected',row.querySelector('input').checked);if(save)save.disabled=!selected||!input.value.trim();};
 for(const box of boxes)box.addEventListener('change',sync);input.addEventListener('input',sync);
 dialog.querySelector('[data-group-search169]').addEventListener('input',e=>{const search=e.target.value.trim().toLowerCase();for(const row of rows)row.hidden=!row.dataset.search169.includes(search);dialog.querySelector('[data-group-empty169]').hidden=rows.some(row=>!row.hidden)||!active.length;});
 dialog.querySelector('[data-group-select169]').onclick=()=>{for(const row of rows)if(!row.hidden)row.querySelector('input').checked=true;sync()};
 dialog.querySelector('[data-group-clear169]').onclick=()=>{for(const box of boxes)box.checked=false;sync()};sync();return dialog;
}

export async function bindGroupCards178({root,client,shopId,openForm=null,onLoaded=()=>{},onEdit=()=>{},onRemove=()=>{},onReport=()=>{},canManage=false}){
 const grid=root.querySelector('.group-grid');if(!grid)return;grid.innerHTML='<p role="status">Loading groups…</p>';
 const load=async()=>{try{const data=await client.rpc('jf_groups178',{target_shop:shopId});if(!root.isConnected)return;const groups=data.groups||[];onLoaded(groups);grid.innerHTML=groups.map(g=>`<article class="group-item group-card178"><div class="row between"><h3>${esc(g.name)}</h3><span class="badge">${Number(g.member_count||0)} members</span></div><div class="group-card-stats178"><span><strong>${Number(g.assigned||0).toLocaleString('en-BD')}</strong><small>Assigned customers</small></span><span><strong>${Number(g.active_count||0)}</strong><small>Active Agents</small></span></div><p class="small muted group-pull-line221" data-group-pull-line221="${esc(g.id)}"></p><div class="group-member-preview178">${(g.member_details||[]).slice(0,5).map(m=>`<span class="record-status-pill" title="${esc(m.email||'')}">${esc(m.name||'Agent')}${m.active?'':' · inactive'}</span>`).join('')}${(g.member_details||[]).length>5?`<span>+${g.member_details.length-5} more</span>`:''}</div><div class="row"><button type="button" class="primary" data-group-report178="${esc(g.id)}">View report</button>${canManage&&openForm?`<button type="button" data-group-pull221="${esc(g.id)}">Pull settings</button>`:''}${canManage?`<button type="button" data-group-edit178="${esc(g.id)}">Edit</button><button type="button" data-group-remove178="${esc(g.id)}">Remove</button>`:''}</div></article>`).join('')||'<p>Create your first Agent group.</p>';for(const [attr,handler]of[['report',onReport],['edit',onEdit],['remove',onRemove]])grid.querySelectorAll('[data-group-'+attr+'178]').forEach(b=>b.onclick=()=>handler(groups.find(g=>g.id===b.getAttribute('data-group-'+attr+'178'))));paintGroupPull221({grid,client,shopId,groups,openForm,canManage,reload:load});}catch(e){if(!root.isConnected)return;grid.innerHTML='<p role="alert">Groups could not load. '+esc(e.message)+'</p><button type="button" data-group-retry178>Retry groups</button>';grid.querySelector('[data-group-retry178]').onclick=load;}};await load();
}

// 221: a group's Order Pull settings. Every Agent in the group follows them; removing them gives each Agent back their own.
function paintGroupPull221({grid,client,shopId,groups,openForm,canManage,reload}){
 for(const g of groups){const line=grid.querySelector(`[data-group-pull-line221="${CSS.escape(g.id)}"]`);if(!line)continue;
  client.rpc('jf_group_pull_config221',{target_shop:shopId,target_group:g.id,config:null}).then(cfg=>{if(!line.isConnected)return;line.textContent=cfg?.configured?'Order Pull (group rule): '+pullSummary221(cfg):'Order Pull: each Agent uses own settings';}).catch(()=>{if(line.isConnected)line.textContent=''});}
 if(!canManage||!openForm)return;
 grid.querySelectorAll('[data-group-pull221]').forEach(b=>b.onclick=()=>openGroupPull221({client,shopId,group:groups.find(g=>g.id===b.dataset.groupPull221),openForm,reload}));
}
function openGroupPull221({client,shopId,group,openForm,reload}){
 if(!group)return;let options=null,loaded=false;
 const dialog=openForm('Pull settings · '+group.name,`<p class="small muted">Every Agent in this group follows these Take More Orders settings (their own settings are kept and apply again if they leave the group). One customer still never goes to two Agents.</p><section class="account-inline-pull account-section190"><header><h3>Take More Orders</h3><p class="small muted">Set what every Agent in this group can pull.</p></header><div data-pull-inline-body data-group-pull-body221 aria-live="polite"><p class="small muted">Loading Order Pull options…</p></div></section><div data-group-pull-remove221 hidden class="section-gap"><button type="button" class="danger" data-group-pull-clear221>Stop group rule (Agents use their own settings)</button></div>`,async f=>{
  if(!loaded||!options)throw Error('Order Pull options are still loading. Please retry.');
  await client.rpc('jf_group_pull_config221',{target_shop:shopId,target_group:group.id,config:readPullConfig221(f,options)});await reload();
 });
 dialog?.classList?.add('account-edit190');
 const body=dialog?.querySelector('[data-group-pull-body221]');if(!body)return dialog;
 Promise.all([client.rpc('jf_group_pull_config221',{target_shop:shopId,target_group:group.id,config:null}),client.rpc('jf_agent_pull_option_counts',{target_shop:shopId})]).then(([cfg,counts])=>{
  if(!dialog.isConnected)return;options=renderPullEditor221(body,cfg||{},counts,{subject:'group'});loaded=true;
  const remove=dialog.querySelector('[data-group-pull-remove221]');if(cfg?.configured&&remove){remove.hidden=false;remove.querySelector('button').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{await client.rpc('jf_group_pull_config221',{target_shop:shopId,target_group:group.id,config:{remove:true}});dialog.close?.();await reload();}catch(error){button.disabled=false;const msg=dialog.querySelector('.online-message');if(msg)msg.textContent=error.message;}};}
 }).catch(error=>{if(dialog.isConnected)body.textContent='Order Pull settings could not load: '+error.message;});
 return dialog;
}
// 221: Users page cards show the Pull setting that really applies (own or group), not the old permissions.pull flag.
export function patchAgentPullCards221(root,client,shopId){
 const cards=[...root.querySelectorAll('.compact-user')];if(!cards.length)return;
 client.rpc('jf_agent_pull_overview221',{target_shop:shopId}).then(rows=>{
  const byId=new Map((Array.isArray(rows)?rows:[]).map(r=>[r.membership_id,r]));
  for(const card of cards){if(!card.isConnected)continue;const id=card.querySelector('[data-original-id]')?.dataset.originalId,row=id&&byId.get(id);if(!row)continue;
   const stat=[...card.querySelectorAll('.compact-user-stats span')].find(s=>/Self-pull/.test(s.textContent));if(stat)stat.innerHTML=`Self-pull <b>${row.enabled?'On':'Off'}</b>`;
   const line=[...card.querySelectorAll('div.small.muted')].find(d=>/per pull/.test(d.textContent));if(line)line.textContent=`${Number(row.batch_size)||20} per pull · ${Number(row.daily_limit)||50}/day`+(row.group_name?` · group “${row.group_name}” rule`:'');}
 }).catch(()=>{});
}
