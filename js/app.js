/* ThreadIQ app shell: boot, router, registration, dashboard, vehicles UI, settings. */
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)};
const prof=()=>{const p=JSON.parse(localStorage.getItem('tiq_profile')||'null');return p&&window.__user?{...p,name:window.__user.name}:p};
let navFwd=true,isBack=false,curBack=false,navBusy=false,curHash='',navReset=false;const SP={},NS=[];  /* NS = pages we came from, so Back returns to the page you opened this one from */
/* Pages where you DO something (add / edit / replace / rotate / inspect). When such a page is finished it is REPLACED by the next page, so Back never returns to a stale, already-saved form. */
const ACTION_PAGES=new Set(['vehicle-add','vehicle-edit','tyre-add','tyre-edit','library-add','library-edit','maintenance-add','replacement','rotation','inspection','import']);let navRepl=false;
const go=r=>{if(navBusy){/* redirect while a page is loading: replace it, never add it to Back */if(curBack&&'#'+r===curHash)return goBack();navFwd=false;return location.replace('#'+r)}const cp=curHash.slice(1).split('/')[0],tp=String(r).split('/')[0];if(ACTION_PAGES.has(cp)&&tp!==cp)navRepl=true;if(location.hash!=='#'+r)navFwd=true;if(navRepl&&location.hash!=='#'+r)location.replace('#'+r);else{navRepl=false;location.hash=r}},goBackTo=r=>{navFwd=false;isBack=true;location.hash=r};
const goTab=r=>{if(location.hash==='#'+r||(r==='home'&&!location.hash)){NS.length=0;return route()}navReset=true;go(r)};
const goBack=()=>{let p=NS.pop();while(p&&p===location.hash)p=NS.pop();goBackTo(p?p.slice(1):'home')};
addEventListener('scroll',()=>{if(!navBusy&&curHash)SP[curHash]=window.scrollY},{passive:true});
let draft={axles:[...PRESETS[6]],cat:'t6',photo:''};
const HEALTHY=['Good','Satisfactory'],CRIT=['Critical','Unserviceable'];

async function boot(){
  await DB.open();await loadVC();await normalizeData();await loadCanon();{const n=await unifyTyreIds();if(n)setTimeout(()=>toast(n+' tyre code'+(n===1?'':'s')+' changed to the serial number'),2600)}if('serviceWorker'in navigator){const native=window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform();
    if(native){navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()));if(window.caches)caches.keys().then(k=>k.forEach(x=>caches.delete(x)))}else navigator.serviceWorker.register('sw.js').catch(()=>{})}
  setTimeout(()=>{$('#preloader').style.opacity=0;setTimeout(()=>$('#preloader').remove(),500);Cloud.gate(()=>prof()?gate(start):register())},1900)}
function register(){const r=$('#register');r.classList.remove('hidden');r.style.cssText='padding:30px 18px;max-width:480px;margin:auto';
  r.innerHTML=`${LOGOIMG(230)}<p class="mut" style="text-align:center">Technician Registration</p><form id="rf" class="card" style="margin-top:16px">
  <label>Inspector / Technician Name *</label><input id="rn" required><label>Employee ID (optional)</label><input id="re"><label>Department (optional)</label><input id="rd"><label>Company Name (optional)</label><input id="rc"><br><button class="btn">Submit &amp; Continue</button></form>`;
  $('#rf').onsubmit=e=>{e.preventDefault();localStorage.setItem('tiq_profile',JSON.stringify({name:$('#rn').value.trim(),emp:$('#re').value.trim(),dept:$('#rd').value.trim(),company:$('#rc').value.trim()}));r.classList.add('hidden');gate(start)}}
function start(){chrome();['#top','#nav'].forEach(s=>$(s).classList.remove('hidden'));window.onhashchange=route;route()}
const soon=(t,ph)=>{$('#view').innerHTML=`<h2>${t}</h2><div class="card mut">This module is coming in ${ph}.</div>`};
function showErr(e){console.error(e);$('#view').innerHTML=`<h2>Something went wrong</h2><div class="card"><div style="color:var(--bad)">${esc((e&&e.message)||e)}</div><div class="mut" style="margin-top:8px">This page could not be opened. Go back and try again. If it keeps happening, send a screenshot of this message.</div><button class="btn" style="margin-top:10px" onclick="goBack()">Go Back</button></div>`}
window.addEventListener('unhandledrejection',e=>{try{toast('Error: '+((e.reason&&e.reason.message)||e.reason))}catch(x){}});
async function route(){document.querySelectorAll('.pkov').forEach(e=>e.remove());document.body.classList.remove('pkopen');const h=(location.hash||'#home').slice(1),[p,arg]=h.split('/'),key='#'+h,restore=navFwd?0:(SP[key]||0);
  if(navReset){NS.length=0;navReset=false;navRepl=false}else if(navFwd){if(navRepl){if(NS[NS.length-1]===key)NS.pop()}else if(curHash&&curHash!==key)NS.push(curHash);navRepl=false}else if(NS[NS.length-1]===key)NS.pop();navFwd=false;curBack=isBack;isBack=false;navBusy=true;{const i=NS.indexOf(key);if(i>=0)NS.length=i} /* never keep the current page in the Back list */
  const tab=['vehicles','vehicle-add','vehicle','vehicle-edit','fit'].includes(p)?'vehicles':p==='find'?'find':['reports','report'].includes(p)?'reports':['settings','import','users','activity','account'].includes(p)?'settings':p==='home'?'home':'';
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.r===tab));
  $('#view').innerHTML='';
  const R={home,vehicles,'vehicle-add':vAdd,vehicle:vDetail,inspection,'size-report':sizeReport,history:inspHistory,replacement,rotation,maintenance,'maintenance-add':maintenanceForm,jobcard:jobCard,'inspection-view':inspView,more,settings,inventory,tyre:tyreView,'tyre-add':tyreForm,alerts:alertsView,analytics,reports,report:reportView,pressure,'tyre-edit':tyreEdit,'vehicle-edit':vehicleEdit,import:importView,account:accountView,users:usersView,activity:activityView,library,'library-add':libForm,'library-edit':libForm,fit:fitPage,find:findView,recent:recentView};
  const L={inspection:'Inspection|Phase 3',analytics:'Analytics|Phase 5',inventory:'Tyre Inventory|Phase 2',replacement:'Replacement|Phase 4',rotation:'Rotation|Phase 4',reports:'Reports|Phase 5',history:'Inspection History|Phase 3',maintenance:'Maintenance|Phase 4',pressure:'Pressure Monitoring|Phase 3'};
  try{if(typeof routeBlocked==='function'&&routeBlocked(p))deniedPage();else if(R[p])await R[p](arg);else if(L[p])soon(...L[p].split('|'));else go('home')}catch(e){showErr(e)}finally{curHash=key;navBusy=false;if(typeof refreshBell==='function')refreshBell();scrollTo(0,restore);if(restore)[60,200,500].forEach(ms=>setTimeout(()=>{if(curHash===key&&Math.abs(scrollY-restore)>4)scrollTo(0,restore)},ms))}}

function vAdd(){const d=draft,opt=a=>a.map(x=>`<option>${x}</option>`).join('');
  $('#view').innerHTML=`<h2>Add New Vehicle</h2><form id="vf" class="card">
  <label>Vehicle Category</label><select id="cat">${Object.entries(CATS).map(([k,c])=>`<option value="${k}" ${k==d.cat?'selected':''}>${c.label}</option>`).join('')}</select>
  <label>Number of Wheels (loads default axle layout)</label><select id="wh"></select>
  <label>Axle Layout (tap to toggle Single / Dual)</label><div class="chips" id="axl"></div><div class="mut" id="wsum"></div><div class="diagram" id="dg"></div>
  <label>Vehicle Registration Number *</label><input id="reg" required placeholder="JH09AB1234" style="text-transform:uppercase">
  <label>Vehicle Code (your fleet / equipment code, optional)</label><input id="vcode" placeholder="e.g. DT-12">
  <div class="row"><div><label>Manufacturer *</label><select id="make">${opt(MAKES)}</select></div><div><label>Model *</label><input id="model" required></div></div>
  <label>Vehicle Type</label><input id="vtype" placeholder="Dump Truck / Tipper / Bus...">
  <label>Chassis Number (optional)</label><input id="chas"><label>Deployment Location</label><input id="loc"><label>Company / Contractor</label><input id="comp" value="${esc(prof().company)}">
  <div class="row"><div><label>Initial Odometer (KM)</label><input id="km" type="number" min="0" inputmode="numeric"></div><div><label>Initial Engine Hours</label><input id="eh" type="number" min="0" step="0.1"></div></div>
  <label>Date of Registration</label><input id="dor" type="date"><label>Vehicle Photo (optional)</label><input id="ph" type="file" accept="image/*"><img id="pv" class="photo hidden"><br>
  <button class="btn">Save Vehicle</button></form>`;
  const drawAx=()=>{$('#axl').innerHTML=d.axles.map((a,i)=>`<span class="chip ${a=='D'?'d':''}" onclick="tgl(${i})">Axle ${i+1}: ${a=='D'?'Dual':'Single'}</span>`).join('')+`<span class="chip add" onclick="addAx()">+ Axle</span>${d.axles.length>1?'<span class="chip add" onclick="rmAx()">− Axle</span>':''}`;
    $('#wsum').textContent='Total wheels: '+wheelsOf(d.axles);$('#dg').innerHTML=diagram({axles:d.axles});const w=String(wheelsOf(d.axles));if([...$('#wh').options].some(o=>o.value==w))$('#wh').value=w};
  window.tgl=i=>{d.axles[i]=d.axles[i]=='D'?'S':'D';drawAx()};window.addAx=()=>{if(d.axles.length<8){d.axles.push('D');drawAx()}};window.rmAx=()=>{d.axles.pop();drawAx()};
  const fillW=()=>{const w=CATS[$('#cat').value].wheels;$('#wh').innerHTML=opt(w);drawAx()};
  $('#cat').onchange=()=>{d.cat=$('#cat').value;d.axles=[...PRESETS[CATS[d.cat].wheels[0]]];fillW()};
  $('#wh').onchange=()=>{d.axles=[...PRESETS[$('#wh').value]];drawAx()};fillW();
  $('#ph').onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),s=Math.min(1,640/im.width);c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);d.photo=c.toDataURL('image/jpeg',.7);$('#pv').src=d.photo;$('#pv').classList.remove('hidden')};im.src=URL.createObjectURL(f)};
  $('#vf').onsubmit=async e=>{e.preventDefault();const reg=$('#reg').value.trim().toUpperCase(),all=await DB.all('vehicles');
    if(all.some(v=>normReg(v.reg)===normReg(reg)))return toast('This registration number is already saved');
    const code=$('#vcode').value.trim();if(code&&all.some(v=>v.code&&normReg(v.code)===normReg(code)))return toast('This vehicle code is already used');
    const v={id:await DB.nextId('VH',4),reg,code,make:$('#make').value,model:$('#model').value.trim(),category:d.cat,axles:[...d.axles],wheels:wheelsOf(d.axles),vtype:$('#vtype').value,chassis:$('#chas').value,location:$('#loc').value,company:$('#comp').value,photo:d.photo,odo:+$('#km').value||0,hours:+$('#eh').value||0,regDate:$('#dor').value,active:true,created:new Date().toISOString(),createdBy:prof().name};
    try{await DB.put('vehicles',v)}catch(x){return toast(x.message)}draft={axles:[...PRESETS[6]],cat:'t6',photo:''};toast('Vehicle saved');go('vehicle/'+v.id)}}
async function archiveV(id){if(!confirm('Archive this vehicle? Its history will be kept. You can restore or delete it later from Fleet > Archived.'))return;try{await Logic.setActive(id,false)}catch(x){return toast(x.message)}toast('Archived');vTab='active';go('vehicles')}
async function backup(){const d=await DB.exportAll();d.profile=prof();d.settings=cfg();const txt=JSON.stringify(d,null,1),name='threadiq-backup-'+localISO().slice(0,10)+'.json',P=(window.Capacitor&&Capacitor.Plugins)||{};
  try{if(P.Filesystem&&P.Share){const r=await P.Filesystem.writeFile({path:name,data:txt,directory:'CACHE',encoding:'utf8'});await P.Share.share({title:'ThreadIQ Backup',text:'ThreadIQ backup '+name,url:r.uri,dialogTitle:'Where do you want to save the backup?'});markBackup();return}
  const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));el.download=name;el.click();markBackup()}catch(x){if(!/cancel/i.test(x.message||''))toast('Backup fail: '+(x.message||x))}}
boot().catch(e=>{console.error(e);const p=$('#preloader');if(p)p.remove();$('#view').innerHTML=`<div class="card" style="margin:20px"><h3>App start nahi ho payi</h3><div class="mut">${esc((e&&e.message)||e)}</div><button class="btn" style="margin-top:12px" onclick="location.reload()">Dobara try karo</button></div>`});

/* Android hardware back button (Capacitor App plugin). Inner pages go back to parent/home; Home needs a double press to exit. */
(()=>{const A=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;if(!A)return;let last=0;
A.addListener('backButton',()=>{const h=(location.hash||'#home').slice(1).split('/')[0];
 if(!$('#register').classList.contains('hidden')||!$('#lock').classList.contains('hidden')||$('#nav').classList.contains('hidden'))return A.exitApp();
 if(h==='home'||h===''){if(Date.now()-last<2000)return A.exitApp();last=Date.now();return toast('Press back again to exit')}
 if(h==='inspection'&&window.insBack&&insBack())return;const ov=document.querySelector('.pkov');if(ov){ov.__close?ov.__close():ov.remove();document.body.classList.remove('pkopen');return}goBack()})})();
