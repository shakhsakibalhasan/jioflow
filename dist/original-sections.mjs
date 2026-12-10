import{resetFollowup171}from'./custom-statuses.mjs?v=cb589dfdb4';
import {compactOrdersSummary167} from './workspace-design.mjs?v=cb589dfdb4';
const watched132=new WeakSet();
// Remove cancellation navigation/actions, retaining saved history and dismiss buttons.
export function removeCancelledUi132(root){
 const Observer=root.ownerDocument?.defaultView?.MutationObserver;if(Observer&&!watched132.has(root)){watched132.add(root);new Observer(changes=>{if(changes.some(c=>c.addedNodes.length))removeCancelledUi132(root)}).observe(root,{childList:true,subtree:true})}
 root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(el=>{const label=el.querySelector('.label,.tile-label')?.textContent.trim()||'';if(/^cancelled(?: orders| customers| follow-ups)?$/i.test(label))el.remove()});
 root.querySelectorAll('[data-original-tab]').forEach(el=>{if(/^cancelled?$/i.test(el.dataset.originalTab||''))el.remove()});
 root.querySelectorAll('select option').forEach(el=>{if(/^cancelled?$/i.test(el.value||el.textContent.trim()))el.remove()});
 root.querySelectorAll('[data-order-cancel]').forEach(el=>el.remove());
}

import {simplifyAgentDashboard118} from './agent-workspace.mjs?v=cb589dfdb4';
import {placeHeaderControls,bindPeriodPicker135} from './header-controls.mjs?v=cb589dfdb4';
import {cachedWorkspaceRecords} from './record-cache.mjs?v=cb589dfdb4';
import {showLoading} from './loading.mjs?v=cb589dfdb4';
import {recordTarget,recordStatus,summaryTarget} from './record-routing.mjs?v=cb589dfdb4';
import {bindCustomerImport} from './live-customer-import.mjs?v=cb589dfdb4';
const supported=new Set(['dashboard','products','customers','followups','permanent','team','profile','shop','orders','new','import','courier','profit','agentreports','settings','platformsettings']);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createOriginalSections({client,navigate,onLiveAction=()=>false,onReady=()=>{},bridge=()=>window.JioFlowOriginalViews}){
 let generation=0,viewContext=null;
 function bind(root,ready=true){if(viewContext?.section==='orders')compactOrdersSummary167(root,viewContext.accountRole==='Owner'||viewContext.accountRole==='Creator'||viewContext.members?.some(m=>m.user_id===viewContext.profile.id&&m.shop_id===viewContext.shop.id&&m.permissions?.profit===true));if(!['dashboard','profit','profitdetail','agentreports','agentdetail','orders'].includes(viewContext?.section))root.querySelectorAll('.stats,.section-overview,.overview-charts,.dashboard-metrics,.dashboard-actions,.metric-tile,.insight-tile,.overview-tile').forEach(el=>el.remove());
  const active=bridge().currentSection?.();if(active)viewContext={...viewContext,section:active};
  root.querySelectorAll('[data-original-action]').forEach(b=>b.onclick=()=>{const action=JSON.parse(b.dataset.originalAction);let target=recordTarget(action,viewContext?.section);if(action.name==='openStatus')target={section:'followups',filters:{entity:'customers',status:recordStatus(b.querySelector('span')?.textContent)}};if(action.name==='sourceQueue')target={section:'followups',filters:{entity:'customers',status:'assigned',source:b.querySelector('span')?.textContent||''}};if(target){if(viewContext?.section==='dashboard'&&['orders','followups','customers','permanent','courier'].includes(target.section)){root.ownerDocument.documentElement.dataset.jfRecordScroll=target.section+':'+viewContext.shop.id;root.ownerDocument.documentElement.dataset.jfRecordScrollAt=String(Date.now())}navigate(target.section,{...(target.section==='agentreports'&&viewContext?.recordFilter?.agent_id?{agent_id:viewContext.recordFilter.agent_id}:{}),...target.filters,...(target.filters.entity==='orders'?bridge().reportWindow?.()||{}:{})});return}root.innerHTML=bridge().action(action);bind(root)});
  root.querySelectorAll('[data-original-summary]').forEach(b=>b.onclick=()=>{const target=summaryTarget(b.dataset.originalSummary,viewContext?.section);if(viewContext?.section==='dashboard'&&['orders','followups','customers','permanent','courier'].includes(target.section)){root.ownerDocument.documentElement.dataset.jfRecordScroll=target.section+':'+viewContext.shop.id;root.ownerDocument.documentElement.dataset.jfRecordScrollAt=String(Date.now())}navigate(target.section,target.filters)});
  root.querySelectorAll('[data-original-live]').forEach(b=>b.onclick=async()=>{const note=root.querySelector('.original-connection-notice');try{const ok=await onLiveAction(b.dataset.originalLive,b.dataset.originalId);if(!ok)throw Error('This action is unavailable for this record or your account permissions.');}catch(error){if(note){note.hidden=false;note.textContent=error.message}}});
  root.querySelectorAll('[data-original-preview]').forEach(b=>b.onclick=()=>{if(b.dataset.originalPreview==='agentForm'&&!b.dataset.originalId){const allowed=['Creator','Owner'].includes(viewContext?.accountRole)||viewContext?.accountRole==='Admin'&&viewContext.members?.some(m=>m.shop_id===viewContext.shop.id&&m.user_id===viewContext.profile.id&&m.status==='active'&&m.permissions?.users===true);if(allowed)navigate('team',{add_role:'agent'});return}bridge().preview(b.dataset.originalPreview,b.dataset.originalId);const modal=root.ownerDocument.getElementById('modal');modal?.querySelectorAll('[data-original-live]').forEach(button=>button.onclick=()=>{if(onLiveAction(button.dataset.originalLive,button.dataset.originalId))modal.close()})});
  root.querySelectorAll('[data-original-nav]').forEach(b=>b.onclick=()=>navigate({customers:'followups',team:'team',stores:'shops',creator:'dashboard'}[b.dataset.originalNav]||b.dataset.originalNav));
  const update=(type,value)=>{const html=bridge().interact(type,value);if((type==='range'||type==='shift')&&viewContext?.section){const window=bridge().reportWindow?.()||{};const filters={...viewContext.recordFilter,report_start:window.report_start||null,report_end:window.report_end||null};if(['followups','customers','permanent'].includes(viewContext.section)){for(const key of ['af_order_date','af_order_from','af_order_to'])delete filters[key];filters.af_range=typeof value==='object'?value.key:'custom'}navigate(viewContext.section,viewContext.section==='followups'?resetFollowup171(filters,viewContext.accountRole):filters);return}root.innerHTML=html;bind(root)};
  root.querySelectorAll('[data-original-range]').forEach(input=>input.onchange=()=>update('range',input.value));
  root.querySelectorAll('[data-original-range]').forEach(input=>{const dates=bridge().reportWindow?.()||{};bindPeriodPicker135(input,{key:({'1':'today','7':'last7','30':'last30','all':'lifetime'})[input.value]||input.value,from:dates.report_start?new Date(Date.parse(dates.report_start)+21600000).toISOString().slice(0,10):'',to:dates.report_end?new Date(Date.parse(dates.report_end)-1+21600000).toISOString().slice(0,10):'',onApply:window=>update('range',window)})});
  root.querySelectorAll('[data-original-shift]').forEach(b=>b.onclick=()=>update('shift',b.dataset.originalShift));
  root.querySelectorAll('[data-original-filter]').forEach(input=>input.onchange=()=>update('filter',{key:input.dataset.originalFilter,value:input.value}));
  root.querySelectorAll('[data-original-export]').forEach(b=>b.onclick=()=>bridge().export(b.dataset.originalExport));
  root.querySelectorAll('[data-original-page]').forEach(b=>b.onclick=()=>update('page',b.dataset.originalPage));
  root.querySelectorAll('[data-original-rows]').forEach(input=>input.onchange=()=>update('rows',input.value));
  root.querySelectorAll('[data-original-chart]').forEach(b=>b.onclick=()=>update('chart',b.dataset.originalChart));
  root.querySelectorAll('[data-original-tab]').forEach(b=>b.onclick=()=>['orders','followups','customers','permanent','courier'].includes(viewContext?.section)?navigate(viewContext.section,{...(viewContext.recordFilter||{}),entity:['orders','courier'].includes(viewContext.section)?'orders':'customers',status:recordStatus(b.dataset.originalTab)}):update('tab',b.dataset.originalTab));
  root.querySelectorAll('[data-original-filters]').forEach(b=>b.onclick=()=>{const panel=root.querySelector('.filter-panel');if(panel&&root.querySelector('[data-live-record-panel]')){panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));return}update('filters')});
  root.querySelectorAll('[data-original-search]').forEach(input=>{input.onchange=()=>update('search',input.value);input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();update('search',input.value)}}});
  root.querySelectorAll('[data-original-form]').forEach(form=>form.onsubmit=e=>e.preventDefault());if(viewContext?.accountRole==='Agent'&&viewContext?.section==='dashboard')simplifyAgentDashboard118(root);
  root.querySelectorAll('.label,.tile-label,h1,h2,h3,[data-original-tab]').forEach(el=>{for(const text of [...el.childNodes])if(text.nodeType===3&&/Permanent clients/i.test(text.textContent))text.textContent=text.textContent.replace(/Permanent clients/gi,'Permanent Customer')});
  removeCancelledUi132(root);
  if(ready){placeHeaderControls(root,root.querySelector('.original-header-actions'));onReady(root,viewContext);bindCustomerImport(root,viewContext,client);}
 }
 return {supports:section=>supported.has(section),clear(){generation++},async mount({root,section,shop,profile,shops,profiles,members,accountRole,canFinance,recordFilter=null,progressive=false,fullLoading=false,workspaceClient=null,supervisorCanLayout=false,supervisorCanWork=false}){
  const current=++generation;if(!supported.has(section))return;
  if(!shop&&!['profile','platformsettings'].includes(section)){root.innerHTML='<section class="card"><h2>Select a business</h2><p>Select a shop above to open its original workspace screen.</p></section>';return}
  const pageClient=workspaceClient||client;
  const directPanel=progressive&&(['dashboard','new','orders','courier','customers','followups','permanent','agentreports'].includes(section)||Boolean(recordFilter?.entity));
  root.classList.remove('page-enter');if(['dashboard','followups','customers','permanent'].includes(section))root.dataset.layoutPending155='true';const finishLoading=fullLoading&&!directPanel?showLoading({scope:root}):()=>{};
  try{
   if(directPanel){const original=bridge();if(!original)throw new Error('Screen assets could not be loaded. Refresh to retry.');viewContext={section,shop,profile,shops,profiles,members,records:{},accountRole,recordFilter,fullLoading,workspaceClient,supervisorCanLayout,supervisorCanWork};root.innerHTML=original.render(section,viewContext);root.querySelectorAll('.metric-tile,.insight-tile,.overview-tile').forEach(el=>{const value=el.querySelector('strong');if(value)value.textContent='—';const foot=el.querySelector('.metric-context');if(foot)foot.textContent='Updating totals…';const badge=el.querySelector('.change-badge');if(badge)badge.textContent='—'});bind(root);if(section!=='dashboard'||accountRole==='Agent')return}
   if(!directPanel)root.innerHTML='<section class="card workspace-skeleton167" aria-busy="true"><div></div><div></div><div></div><div></div></section>';
   let records={};if(shop&&!['settings','platformsettings','import','profile','shop'].includes(section)){
    records=await cachedWorkspaceRecords(pageClient,{shop:shop.id,finance:canFinance===true},async()=>{
    let records={};const scoped='select=*&shop_id=eq.'+encodeURIComponent(shop.id);
    const [orders,products,customers]=await Promise.all([(section==='dashboard'?pageClient.rpc('jf_workspace_page_fast',{target_shop:shop.id,entity:'orders',filters:{status:'all',_page_size:50,...(recordFilter?.agent_id?{agent_id:recordFilter.agent_id}:{})},page_number:0}).then(r=>r.rows):pageClient.query('jf_orders',scoped+'&archived_at=is.null&order=created_at.desc&limit=50')),pageClient.query('jf_products',scoped+'&archived_at=is.null&order=created_at.desc&limit=50'),(section==='dashboard'?pageClient.rpc('jf_workspace_page_fast',{target_shop:shop.id,entity:'customers',filters:{status:'all',_page_size:50,...(recordFilter?.agent_id?{agent_id:recordFilter.agent_id}:{})},page_number:0}).then(r=>r.rows):pageClient.query('jf_customers',scoped+'&archived_at=is.null&order=updated_at.desc&limit=50'))]);
    records={orders:orders||[],products:products||[],customers:customers||[],items:[],payments:[],followups:[],costs:[],finance:[]};
    const collect=async(table,filter)=>{const rows=[];for(let offset=0;;offset+=1000){const part=await pageClient.query(table,scoped+filter+'&order=id.asc&limit=1000&offset='+offset);rows.push(...(part||[]));if(!part||part.length<1000)break}return rows};
    const orderFilter='&order_id=in.('+records.orders.map(o=>o.id).join(',')+')';
    const [items,payments,followups,finance,costs]=await Promise.all([
     records.orders.length?collect('jf_order_items',orderFilter):[],records.orders.length?collect('jf_payments',orderFilter):[],
     records.customers.length?pageClient.query('jf_followups',scoped+'&customer_id=in.('+records.customers.map(c=>c.id).join(',')+')&limit=50'):[],
     canFinance&&records.orders.length?pageClient.query('jf_order_finance',scoped+orderFilter):[],
     canFinance&&records.products.length?pageClient.query('jf_product_costs',scoped+'&product_id=in.('+records.products.map(p=>p.id).join(',')+')&limit=50'):[]]);
    Object.assign(records,{items:items||[],payments:payments||[],followups:followups||[],finance:finance||[],costs:costs||[]});return records;
    });
   }
   if(current!==generation||(root.matches('.jf-layout-editing')||root.querySelector('.jf-layout-editing,.slot-layout-controls,.workspace-action-page')))return;
   const original=bridge();if(!original)throw new Error('Original screen assets could not be loaded. Refresh the page.');
   viewContext={section,shop,profile,shops,profiles,members,records,accountRole,recordFilter,fullLoading,workspaceClient,supervisorCanLayout,supervisorCanWork};
   if(directPanel&&section==='dashboard'){
    // Hydrate chart contents without replacing the live KPI nodes, layout or bindings.
    const holder=root.ownerDocument.createElement('div');holder.innerHTML=original.render(section,viewContext);
    if(accountRole==='Agent'){simplifyAgentDashboard118(root);simplifyAgentDashboard118(holder)}
    const live=root.querySelector('.dashboard-panels'),fresh=holder.querySelector('.dashboard-panels');
    if(live&&fresh){[...live.children].forEach((card,index)=>{const source=fresh.children[index];if(!source)return;card.innerHTML=source.innerHTML;bind(card,false)})}
   }else{root.innerHTML=original.render(section,viewContext);bind(root)}
  }catch(error){if(current===generation&&directPanel&&section==='dashboard'){const note=root.querySelector('.original-connection-notice')||root.ownerDocument.createElement('p');note.classList.add('original-connection-notice');note.hidden=false;note.setAttribute('role','status');note.textContent='Chart details could not load. Your dashboard is still available. Use Refresh to retry.';if(!note.isConnected)root.prepend(note);const charts=root.querySelector('.dashboard-panels');if(charts){charts.dataset.hydrationState='unavailable';charts.querySelectorAll('.breakdown strong,.mini-ring strong,.status-row strong').forEach(el=>el.textContent='—');charts.querySelectorAll('.meter i').forEach(el=>el.style.width='0%');charts.querySelectorAll('.breakdown small').forEach(el=>el.textContent='Details unavailable')}}else if(current===generation)root.innerHTML='<section class="card"><h2>Unable to open this screen</h2><p role="alert">'+esc(error.message)+'</p><p>Refresh to try again. No records were changed.</p></section>'}finally{finishLoading()}
 }};
}
