const stable150=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
// Memory only, partitioned by authenticated client/session and exact query scope.
const caches=new WeakMap(),readCaches=new WeakMap(),countCaches=new WeakMap(),workspaceCaches=new WeakMap();
export function invalidateRecordPages(client){client?.clearReads?.();caches.delete(client);readCaches.delete(client);countCaches.delete(client);workspaceCaches.delete(client)}
export async function recordPage(client,args,method='jf_workspace_page'){if(args.entity==='customers'&&args.filters?.group171){args={...args,filters:{...args.filters,_fast:method==='jf_workspace_page_fast'}};method='jf_followup_page171'}let cache=caches.get(client);if(!cache){cache=new Map();caches.set(client,cache)}const key=stable150([method,client.sessionVersion?.()??null,args]),old=cache.get(key);if(old&&old.until>Date.now())return structuredClone(await old.promise);const entry={until:Infinity};entry.promise=client.rpc(method,args).then(value=>{if(!value||!Array.isArray(value.rows)||!Number.isFinite(Number(value.total)))throw Error('Invalid record response. Refresh and check the database update.');if(value.counts){let counts=countCaches.get(client);if(!counts){counts=new Map();countCaches.set(client,counts)}counts.set(countScope(client,args),{until:Date.now()+15000,value:structuredClone(value.counts)});while(counts.size>30)counts.delete(counts.keys().next().value)}entry.until=Date.now()+15000;entry.value=structuredClone(value);return value}).catch(error=>{if(cache.get(key)===entry)cache.delete(key);throw error});cache.set(key,entry);while(cache.size>30)cache.delete(cache.keys().next().value);return structuredClone(await entry.promise)}

export async function cachedReadRpc(client,name,args){
 if(!['jf_workspace_summary','jf_workspace_tools','jf_agent_workspace_context'].includes(name)||name==='jf_workspace_tools'&&args.tool!=='load')throw Error('Only workspace reads can be cached.');
 let cache=readCaches.get(client);if(!cache){cache=new Map();readCaches.set(client,cache)}
 const key=stable150([client.sessionVersion?.()??null,name,args]),old=cache.get(key);if(old&&old.until>Date.now())return structuredClone(await old.promise);
 const entry={until:Infinity};entry.promise=(name==='jf_workspace_summary'?reportDeadline(client.rpc(name,args)):client.rpc(name,args)).then(value=>{entry.until=Date.now()+10000;return value}).catch(e=>{if(cache.get(key)===entry)cache.delete(key);throw e});cache.set(key,entry);while(cache.size>30)cache.delete(cache.keys().next().value);return structuredClone(await entry.promise);
}

function countScope(client,args){const filters={...args.filters};delete filters.status;return stable150([client.sessionVersion?.()??null,args.target_shop,args.entity,Object.fromEntries(Object.entries(filters).sort(([a],[b])=>a.localeCompare(b)))])}
export function peekRecordCounts(client,args){const item=countCaches.get(client)?.get(countScope(client,args));return item&&item.until>Date.now()?structuredClone(item.value):null}

// Reuse dashboard hydration only within this authenticated client and exact scope.
export async function cachedWorkspaceRecords(client,scope,read){
 let cache=workspaceCaches.get(client);if(!cache){cache=new Map();workspaceCaches.set(client,cache)}
 const key=stable150([client.sessionVersion?.()??null,scope]),old=cache.get(key);if(old&&old.until>Date.now())return structuredClone(await old.promise);
 const entry={until:Infinity};entry.promise=Promise.resolve().then(read).then(value=>{entry.until=Date.now()+15000;return value}).catch(error=>{if(cache.get(key)===entry)cache.delete(key);throw error});cache.set(key,entry);while(cache.size>20)cache.delete(cache.keys().next().value);return structuredClone(await entry.promise);
}

export function reportDeadline(promise,milliseconds=12000){let timer;return Promise.race([promise,new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(new Error('Reporting request took too long. Retry totals.')),milliseconds)})]).finally(()=>clearTimeout(timer));}

export async function progressiveRecordPage(client,args,onDetails){
 const fullKey=stable150(['jf_workspace_page',client.sessionVersion?.()??null,args]),full=caches.get(client)?.get(fullKey);
 if(full?.value&&full.until>Date.now())return structuredClone(full.value);
 const rows=await recordPage(client,args,'jf_workspace_page_fast');
 recordPage(client,args).then(value=>setTimeout(()=>onDetails(value,null),0)).catch(error=>setTimeout(()=>onDetails(null,error),0));
 return rows;
}

// Refresh changed workspace data only when the user is not editing.
export function createWorkspaceSync152({blocked,refresh,onError=()=>{}}){
 let scope=null,known=null,pending=null,running=false;
 return {reset(){scope=null;known=null;pending=null},async observe(nextScope,stamp){
 if(stamp==null)return;const signature=stable150(stamp);
 if(scope!==nextScope){scope=nextScope;known=signature;pending=null;return}
 if(signature!==known)pending={signature,stamp};
 if(!pending||running||blocked())return;
 const next=pending,turn=scope;running=true;
 try{const applied=await refresh(next.stamp);if(applied===false)return;if(scope===turn){known=next.signature;if(pending===next)pending=null}}catch(error){onError(error)}finally{running=false}
 }};
}
