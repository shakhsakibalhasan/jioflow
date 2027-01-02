import {mkdir,rm,copyFile,cp,readFile,writeFile} from 'node:fs/promises';
await import('./build-original-views.mjs');
await rm('dist',{recursive:true,force:true});await mkdir('dist');
for(const file of ['pull-editor221.mjs','storage-usage.mjs','mobile.mjs','mobile.css','import-batches.mjs','history-settings.mjs','courier-presets.mjs','page-options.mjs','email-confirmation.mjs','callback-reminders.mjs','filter-labels.mjs','followup-filters.mjs','courier-catalog.mjs','courier-brand.mjs','custom-statuses.mjs','performer-hero.mjs','courier-options.mjs','product-cards.mjs','order-handoff.mjs','order-pull-options.mjs','followup-status.mjs','source-report-chart.mjs','assignment-picker.mjs','header-controls.mjs','metric-trend.mjs','metric-compare201.mjs','agent-workspace.mjs','password-reset.mjs','order-products.mjs','workspace-pages.mjs','import-document.mjs','steadfast-ui.mjs','agent-reports.mjs','permanent-overview.mjs','record-cache.mjs','appearance.mjs','loading.mjs','record-routing.mjs','record-panel.mjs','platform-layout.mjs','courier-overview.mjs','slot-layout.mjs','historical-import.mjs','workspace-tools.mjs','product-images.mjs','live-customer-import.mjs','account-recovery.mjs','business-form.mjs','notifications.mjs','workspace-controls.mjs','online-orders.mjs','original-views.js','original-sections.mjs','account-actions.mjs','workspace-design.mjs','workspace-design.css','online.html','online.js','online.css','online-client.mjs','online-operations.mjs','index.html','styles.css','app.js','auth.js','insights.js','layout.js','workspaces.js','creator.js','refinements.js','bootstrap.js'])await copyFile(file,'dist/'+file);
await cp('assets','dist/assets',{recursive:true,filter:source=>!source.split('/').pop().startsWith('.')});console.log('Built JioFlow in dist/');

// Fetch the static module graph in parallel instead of discovering each import level serially.
const preload=new Set();async function visitModule(file){if(preload.has(file))return;preload.add(file);const source=await readFile(file,'utf8');for(const match of source.matchAll(/(?:from\s*|import\s*)['"](\.\/[^'"]+\.(?:mjs|js))['"]/g)){const dependency=match[1].slice(2);if(!dependency.includes('/')&&!dependency.startsWith('server'))await visitModule(dependency)}}
await visitModule('online.js');for(const html of ['index.html','online.html']){const path='dist/'+html,source=await readFile(path,'utf8');await writeFile(path,source.replace('</head>',[...preload].filter(f=>f!=='online.js').map(f=>'<link rel="modulepreload" href="'+f+'">').join('')+'</head>'))}

// Asset versioning: every file URL gets ?v=<build hash>, so browsers can keep files for a year
// and only download again after a deploy actually changes them (no re-check of ~70 files on each load).
{
 const {createHash}=await import('node:crypto');const {readdir}=await import('node:fs/promises');
 const files=(await readdir('dist')).filter(f=>/\.(?:mjs|js|css|html)$/.test(f)).sort();
 const hash=createHash('sha256');for(const f of files)hash.update(f+'\0'+await readFile('dist/'+f));
 const build=hash.digest('hex').slice(0,10);
 const spec=/((?:\bfrom|\bimport)\s*\(?\s*)(['"])\.\/([A-Za-z0-9_.\-\/]+\.(?:mjs|js))\2/g;
 for(const f of files.filter(f=>/\.(?:mjs|js)$/.test(f))){const path='dist/'+f,source=await readFile(path,'utf8');const next=source.replace(spec,(m,lead,q,name)=>lead+q+'./'+name+'?v='+build+q);if(next!==source)await writeFile(path,next)}
 for(const f of files.filter(f=>f.endsWith('.html'))){const path='dist/'+f,source=await readFile(path,'utf8');
  const next=source.replace(/((?:href|src)=")([A-Za-z0-9_.\-]+\.(?:mjs|js|css))(?:\?v=[^"]*)?"/g,(m,lead,name)=>lead+name+'?v='+build+'"');
  if(next!==source)await writeFile(path,next)}
 console.log('Asset version',build);
}
