// Shared "Take More Orders" settings editor (221): used by Edit account (one Agent) and by a group's Pull settings.
// The markup, input names and the status x tag counts are the same as the original Edit account editor.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Preserve canonical imported values and counts; never invent a label or a count.
const normalize=rows=>(Array.isArray(rows)?rows:[]).filter(row=>row&&typeof row.value==='string'&&row.value.trim()).map(row=>({value:row.value.trim(),count:Math.max(0,Number(row.count)||0)}));

export function renderPullEditor221(inline,initial,counts,{subject='Agent'}={}){
 const statuses=normalize(counts?.imported_statuses),tags=normalize(counts?.customer_tags);
 const optionRows=(rows,selected,prefix)=>rows.length?rows.map((row,i)=>`<label class="pull-choice-row" title="${esc(row.value)}" data-pull-kind="${prefix}" data-pull-base="${row.count}"><input type="checkbox" name="${prefix}_${i}" value="${esc(row.value)}" ${(selected||[]).includes(row.value)?'checked':''}><span class="pull-choice-name">${esc(row.value)}</span><span class="pull-choice-count" aria-label="${row.count.toLocaleString('en-US')} available customers">(${row.count.toLocaleString('en-US')})</span></label>`).join(''):'<div class="pull-options-empty">No imported values found yet. Add them in your Import Template.</div>';
 const dropdown=(title,caption,rows,selected,prefix)=>`<div class="pull-option-field"><div class="pull-option-label"><strong>${esc(title)}</strong><small>${esc(caption)}</small></div><details class="pull-multiselect pull-premium-select"><summary><span data-pull-summary>${rows.length?esc((selected||[]).filter(v=>rows.some(r=>r.value===v)).length+' selected · '+rows.length+' options'):'No imported options available'}</span><span class="pull-dropdown-chevron" aria-hidden="true">⌄</span></summary><div class="pull-setting-options pull-option-list">${optionRows(rows,selected,prefix)}</div></details></div>`;
 const group=subject==='group';
 inline.innerHTML=`<label class="pull-setting-choice pull-enable"><input type="checkbox" name="pull_enabled" ${initial.enabled?'checked':''}> ${group?'Enable Order Pull for every Agent in this group':'Enable Agent Order Pull'}</label><div class="form-grid pull-number-grid"><label class="field">Orders per Pull<input name="pull_batch" type="number" min="1" max="500" step="1" required value="${Number(initial.batch_size)||20}"><small>Choose 1–500 orders</small></label><label class="field">Daily Limit${group?' (each Agent)':''}<input name="pull_daily" type="number" min="1" max="1000" step="1" required value="${Number(initial.daily_limit)||50}"><small>Choose 1–1,000 orders</small></label></div><label class="pull-setting-choice pull-empty-rule"><input type="checkbox" name="pull_require_empty" ${initial.require_empty?'checked':''}> Only when Processing queue is empty</label><div class="pull-category-heading">Allowed order pools <small>Select the options ${group?'this group':'this Agent'} may pull</small></div>${dropdown('By Imported Status','Values in your Imported Status column',statuses,initial.imported_statuses,'status')}${dropdown('By Customer Tag 1','Values in your Import Template Custom Tag 1 column',tags,initial.customer_tags,'tag')}`;
 inline.querySelectorAll('.pull-multiselect').forEach(details=>details.addEventListener('change',()=>{const count=details.querySelectorAll('input[type=checkbox]:checked').length;const total=details.querySelectorAll('input[type=checkbox]').length;const label=details.querySelector('[data-pull-summary]');if(label)label.textContent=count+' selected · '+total+' options';}));
 // pools220: counts follow the other group's choices (status x tag matrix from the server); Agent gets only the overlap.
 const matrix=Array.isArray(counts?.matrix)?counts.matrix:null;
 if(matrix){
  const cell=new Map(matrix.filter(x=>x&&typeof x.s==='string'&&typeof x.t==='string').map(x=>[x.s.trim()+'\u0001'+x.t.trim(),Math.max(0,Number(x.n)||0)]));
  const heading=inline.querySelector('.pull-category-heading');
  const both=document.createElement('div');both.className='pull-both-hint small muted';both.hidden=true;heading?.after(both);
  const recount=()=>{
   const checked=kind=>[...inline.querySelectorAll(`[data-pull-kind="${kind}"] input:checked`)].map(i=>i.value);
   const st=checked('status'),tg=checked('tag');
   inline.querySelectorAll('[data-pull-kind]').forEach(row=>{
    const input=row.querySelector('input'),kind=row.dataset.pullKind,other=kind==='status'?tg:st;
    const n=other.length?other.reduce((sum,o)=>sum+(cell.get(kind==='status'?input.value+'\u0001'+o:o+'\u0001'+input.value)||0),0):Number(row.dataset.pullBase)||0;
    const badge=row.querySelector('.pull-choice-count');
    if(badge){badge.textContent='('+n.toLocaleString('en-US')+')';badge.setAttribute('aria-label',n.toLocaleString('en-US')+' available customers');}
    row.classList.toggle('pull-choice-zero',n===0);
    input.disabled=n===0&&!input.checked;
   });
   if(st.length&&tg.length){
    const total=st.reduce((sum,s)=>sum+tg.reduce((a,t)=>a+(cell.get(s+'\u0001'+t)||0),0),0);
    both.textContent=`${group?'Each Agent':'Agent'} gets only customers matching both choices: ${total.toLocaleString('en-US')} available`;both.hidden=false;
   }else both.hidden=true;
  };
  inline.addEventListener('change',e=>{if(e.target.closest?.('[data-pull-kind]'))recount();});
  recount();
 }
 return {statuses:statuses.map(row=>row.value),tags:tags.map(row=>row.value)};
}

export function readPullConfig221(f,options){
 const chosen=(prefix,values)=>values.filter((_,i)=>f.get(`${prefix}_${i}`));
 const batchRaw=String(f.get('pull_batch')||'').trim(),dailyRaw=String(f.get('pull_daily')||'').trim();
 const batchValue=Number(batchRaw),dailyValue=Number(dailyRaw);
 if(!/^\d+$/.test(batchRaw)||!Number.isSafeInteger(batchValue)||batchValue<1||batchValue>500)throw Error('Orders per Pull must be a whole number from 1 to 500.');
 if(!/^\d+$/.test(dailyRaw)||!Number.isSafeInteger(dailyValue)||dailyValue<1||dailyValue>1000)throw Error('Daily Limit must be a whole number from 1 to 1000.');
 return {enabled:!!f.get('pull_enabled'),batch_size:batchValue,daily_limit:dailyValue,require_empty:!!f.get('pull_require_empty'),imported_statuses:chosen('status',options.statuses),customer_tags:chosen('tag',options.tags)};
}

export const pullChanged221=(next,prev)=>!prev||['enabled','batch_size','daily_limit','require_empty'].some(k=>next[k]!==prev[k])||JSON.stringify(next.imported_statuses)!==JSON.stringify(prev.imported_statuses||[])||JSON.stringify(next.customer_tags)!==JSON.stringify(prev.customer_tags||[]);

// Short summary used on cards: "On · 20 per pull · 50/day".
export const pullSummary221=s=>s?`${s.enabled?'On':'Off'} · ${Number(s.batch_size)||20} per pull · ${Number(s.daily_limit)||50}/day`:'';
