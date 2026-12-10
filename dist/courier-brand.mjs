import {courierPreset,methodCourierType} from './courier-presets.mjs?v=cb589dfdb4';
import {readProductImage} from './product-images.mjs?v=cb589dfdb4';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const uploadedCourierLogo=value=>typeof value==='string'&&value.length<=360000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)?value:'';
export const courierColor=value=>/^#[a-f\d]{6}$/i.test(value||'')?value:'#00a88c';
export function courierLogo(method={},className='courier-booking-logo'){
 const preset=courierPreset(methodCourierType(method)),logo=uploadedCourierLogo(method.logo_path),name=method.name||preset?.name||'Courier';
 if(logo)return `<img class="${className}" src="${esc(logo)}" alt="${esc(name)}">`;
 if(!preset)return '';
 return `<img class="${className} courier-preset-logo" src="${preset.logo}" alt="${esc(preset.name)}" decoding="async">`;
}
export function courierBrand(method={}){const preset=courierPreset(methodCourierType(method)),color=courierColor(method.brand_color||preset?.color),logo=courierLogo(method,'courier-uploaded-logo'),rgb=[1,3,5].map(n=>parseInt(color.slice(n,n+2),16)),ink=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>160?'#111111':'#ffffff';return `<header class="courier-provider-heading" style="background:${color};color:${ink}"><span class="courier-brand-watermark" aria-hidden="true">${logo||esc(method.name||'Courier')}</span>${logo?`<span class="courier-uploaded-logo-wrap">${logo}</span>`:`<strong class="courier-title">${esc(method.name||'Courier')}</strong>`}</header>`}
export function courierLogoFields(m={}){return `<section class="courier-brand-editor"><h3>Logo & branding</h3><label class="field">Upload your courier logo (PNG, JPEG, WebP · up to 250 KB)<input name="product_image" type="file" accept="image/png,image/jpeg,image/webp"></label><label><input name="remove_product_image" type="checkbox"> Remove saved logo</label><label><input type="checkbox" data-courier-auto-color checked> Pick brand color from uploaded logo</label><label class="field">Brand color<input name="brand_color" type="color" value="${courierColor(m.brand_color||courierPreset(methodCourierType(m))?.color)}"></label><div class="courier-logo-preview" data-courier-logo-preview aria-label="Courier history card preview"></div><p data-courier-logo-message role="status"></p></section>`}
export function bindCourierLogoPreview(dialog,m={}){
 const $=q=>dialog.querySelector(q);let selected,pending=null,error='',selection=0,colorRevision=0,lastType='';
 const draw=()=>{const name=$('[name=provider]')?.value.trim()||m.courier_type||m.provider||'Courier',logo=$('[name=remove_product_image]').checked?'':selected??m.logo_path??'',preset=courierPreset(name);if(lastType!==name&&!selected&&colorRevision===0){$('[name=brand_color]').value=m.brand_color||preset?.color||'#00a88c';lastType=name}$('[data-courier-logo-preview]').innerHTML='<small>History card preview</small><article class="courier-history-card courier-provider-card">'+courierBrand({name,provider:name,logo_path:logo,brand_color:$('[name=brand_color]').value})+'<dl><div><dt>Success rate</dt><dd>—</dd></div><div><dt>Finished parcels</dt><dd>—</dd></div><div><dt>Delivered</dt><dd>—</dd></div><div><dt>Cancelled</dt><dd>—</dd></div></dl></article>';};
 $('[name=product_image]').onchange=()=>{
  const file=$('[name=product_image]').files?.[0],version=++selection,revision=colorRevision;error='';$('[data-courier-logo-message]').textContent='';
  if(!file){selected=undefined;pending=null;draw();return}
  pending=readProductImage(new Map([['product_image',file]])).then(async logo=>{
   if(version!==selection)return;selected=logo;$('[name=remove_product_image]').checked=false;
   if($('[data-courier-auto-color]').checked){const color=await logoBrandColor(logo,dialog.ownerDocument);if(version!==selection)return;if(color&&revision===colorRevision&&$('[data-courier-auto-color]').checked)$('[name=brand_color]').value=color;}
   draw();
  }).catch(e=>{if(version!==selection)return;error=e.message;$('[data-courier-logo-message]').textContent=error;});
 };
 $('[name=brand_color]').oninput=()=>{colorRevision++;$('[data-courier-auto-color]').checked=false;draw()};
 $('[data-courier-auto-color]').onchange=()=>{const revision=++colorRevision,version=selection;pending=(async()=>{if($('[data-courier-auto-color]').checked){const color=await logoBrandColor(selected??m.logo_path,dialog.ownerDocument);if(color&&revision===colorRevision&&version===selection)$('[name=brand_color]').value=color}draw()})()};
 $('[name=remove_product_image]').onchange=draw;$('[name=provider]').addEventListener('input',draw);draw();
 return {async value(){while(pending){const task=pending;await task;if(task===pending)break}if(error)throw Error(error);return $('[name=remove_product_image]').checked?'':selected},draw};
}

// Prefer the dominant chromatic logo pigment; ignore transparent, white and neutral pixels.
export function dominantLogoColor(pixels){const bins=new Map();let neutral=null;for(let i=0;i<pixels.length;i+=4){const [r,g,b,a]=pixels.slice(i,i+4);if(a<160||Math.min(r,g,b)>235)continue;const chroma=Math.max(r,g,b)-Math.min(r,g,b);if(chroma<28){if(!neutral||r+g+b<neutral.reduce((a,b)=>a+b,0))neutral=[r,g,b];continue}const key=[r,g,b].map(v=>v>>4).join(','),entry=bins.get(key)||{n:0,sum:[0,0,0],score:0};entry.n++;entry.sum=entry.sum.map((v,j)=>v+[r,g,b][j]);entry.score+=(chroma/255)*a/255;bins.set(key,entry)}const best=[...bins.values()].sort((a,b)=>b.score-a.score)[0],rgb=best?best.sum.map(v=>Math.round(v/best.n)):neutral;return rgb?'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join(''):null}
export async function logoBrandColor(src,doc=globalThis.document){if(!uploadedCourierLogo(src)||!doc?.defaultView?.Image)return null;try{const image=new doc.defaultView.Image();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Logo decode timeout')),3000);image.onload=()=>{clearTimeout(timer);resolve()};image.onerror=()=>{clearTimeout(timer);reject(Error('Logo cannot be decoded'))};image.src=src});const canvas=doc.createElement('canvas');canvas.width=64;canvas.height=64;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;ctx.drawImage(image,0,0,64,64);return dominantLogoColor(ctx.getImageData(0,0,64,64).data)}catch{return null}}
