/* ThreadIQ v2 - searchable pickers. Any <select> can be turned into a "tap, search, choose" list:
   type a vehicle number, vehicle code, tyre number / serial, brand or size (spaces and dashes are ignored), or scan the barcode.
   The original <select> stays in the page (hidden), so every screen keeps reading its value as before. */
const nk=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const hit=(hay,q)=>{q=String(q||'').trim();if(!q)return true;const h=String(hay).toLowerCase(),n=nk(hay);return q.toLowerCase().split(/\s+/).every(w=>h.includes(w)||(nk(w)&&n.includes(nk(w))))};
function enhance(sel,opt={}){
  if(typeof sel==='string')sel=$(sel);if(!sel||sel.dataset.pk)return;sel.dataset.pk='1';
  const w=document.createElement('div');w.className='pkw';sel.before(w);w.appendChild(sel);sel.classList.add('pk-hid');sel.tabIndex=-1;
  const b=document.createElement('button');b.type='button';b.className='pk';b.innerHTML='<span class="pkt"></span>'+ic('search',18);w.appendChild(b);
  const lab=()=>{const o=sel.options[sel.selectedIndex],has=o&&o.value!=='';b.firstChild.textContent=o&&o.text?o.text:(opt.placeholder||'Tap to search');b.classList.toggle('ph',!has);b.disabled=sel.disabled};
  new MutationObserver(lab).observe(sel,{childList:true,subtree:true,attributes:true});sel.addEventListener('change',lab);sel.__pkLab=lab;lab();
  b.onclick=()=>pkOpen(sel,opt,lab)}
function pkOpen(sel,opt,lab){
  const ov=document.createElement('div');ov.className='pkov';let q='';
  const opts=()=>[...sel.options].map(o=>({v:o.value,t:o.text,s:o.dataset.s||'',sub:o.dataset.sub||'',on:o.selected}));
  ov.innerHTML=`<div class="pks"><div class="pkh"><b>${esc(opt.title||'Search & select')}</b><button type="button" class="pkx" aria-label="Close">✕</button></div><div class="pkq"><input type="search" placeholder="${esc(opt.hint||'Type vehicle number, code or tyre number')}" autocomplete="off" autocapitalize="characters"><button type="button" class="pksc">📷</button></div><div class="pkl"></div></div>`;
  document.body.appendChild(ov);document.body.classList.add('pkopen');const inp=ov.querySelector('input'),L=ov.querySelector('.pkl');
  const close=()=>{ov.remove();document.body.classList.remove('pkopen');window.removeEventListener('popstate',close)},pick=v=>{sel.value=v;lab();close();sel.dispatchEvent(new Event('change',{bubbles:true}))};
  const draw=()=>{const all=opts(),blank=all.filter(o=>o.v===''),rest=all.filter(o=>o.v!==''),m=rest.filter(o=>hit(o.t+' '+o.s+' '+o.sub,q));
    L.innerHTML=blank.map(o=>`<div class="pki clr" data-v="">${esc(o.t)}</div>`).join('')+m.slice(0,150).map(o=>`<div class="pki ${o.on?'on':''}" data-v="${esc(o.v)}"><b>${esc(o.t)}</b>${o.sub?`<small>${esc(o.sub)}</small>`:''}</div>`).join('')+(m.length>150?`<div class="mut" style="padding:10px">Showing 150 of ${m.length}. Type more to narrow down.</div>`:'')+(!m.length?'<div class="mut" style="padding:14px">Nothing matches. Check the number or try fewer letters.</div>':'');
    L.querySelectorAll('.pki').forEach(e=>e.onclick=()=>pick(e.dataset.v));return m};
  inp.oninput=()=>{q=inp.value;draw()};draw();
  ov.querySelector('.pkx').onclick=close;ov.onclick=e=>{if(e.target===ov)close()};
  ov.querySelector('.pksc').onclick=async()=>{const c=await scanCode();if(!c)return;q=cleanSerial(c)||String(c).toUpperCase();inp.value=q;const m=draw();if(m.length===1)pick(m[0].v)};
  setTimeout(()=>inp.focus(),80)}
/* option helpers: searchable text carries the vehicle code, make/model and the tyre numbers fitted on it */
function vOpts(vs,ty,sel,first){return(first===undefined?'<option value="">Select vehicle</option>':first)+vs.map(v=>{const on=(ty||[]).filter(t=>t.vehicleId===v.id);return`<option value="${v.id}" data-s="${esc([v.code,v.make,v.model,v.id,v.chassis,...on.map(t=>t.id)].join(' '))}" data-sub="${esc([v.make+' '+v.model,on.length?on.length+' tyres fitted':''].filter(Boolean).join(' · '))}" ${v.id===sel?'selected':''}>${esc(vTxt(v))}</option>`}).join('')}
function tOpts(ty,vs,sel,first){return(first===undefined?'<option value="">Select tyre</option>':first)+ty.map(t=>{const v=(vs||[]).find(x=>x.id===t.vehicleId);return`<option value="${esc(t.id)}" data-s="${esc([t.serial,t.brand,t.model,t.size,t.pattern,v?vTxt(v):''].join(' '))}" data-sub="${esc([t.brand+' '+(t.model||'')+' · '+t.size,v?vTxt(v)+' · '+posLabel(v,t.positionId):'In store ('+t.status+')'].join(' · '))}" ${t.id===sel?'selected':''}>${esc(t.id+' – '+t.brand+' '+t.size)}</option>`}).join('')}
/* quick filter for lists made of cards: adds a search box above a container and hides cards that do not match */
function listFilter(box,ph){box=typeof box==='string'?$(box):box;if(!box||box.dataset.lf)return;box.dataset.lf='1';const i=document.createElement('input');i.type='search';i.placeholder=ph||'Search';i.style.margin='8px 0';i.autocomplete='off';box.before(i);
  const run=()=>{const q=i.value;[...box.children].forEach(c=>{if(c.classList.contains('lfkeep'))return;c.style.display=hit(c.textContent,q)?'':'none'})};i.oninput=run;new MutationObserver(run).observe(box,{childList:true})}
