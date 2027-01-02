/* Part 1: inspection reminder, WhatsApp report, stepney, tread forecast */
async function planReminders(ask){const N=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications;if(!N)return;
  let p=await N.checkPermissions();if(p.display!=='granted'&&ask)p=await N.requestPermissions();if(p.display!=='granted')return;
  const old=(await N.getPending()).notifications;if(old.length)await N.cancel({notifications:old.map(n=>({id:n.id}))});
  const days=+cfg().inspDays;if(!days)return;
  const ty=await DB.all('tyres'),ins=(await DB.all('inspections')).filter(i=>i.status==='Completed'),list=[];
  for(const v of await DB.all('vehicles')){if(v.active===false||!ty.some(t=>t.vehicleId===v.id))continue;
    const last=ins.filter(i=>i.vehicleId===v.id).map(i=>i.dateTime||i.completedAt).sort().pop(),at=last?new Date(last):new Date();
    if(last)at.setDate(at.getDate()+days);at.setHours(9,0,0,0);while(at<=new Date())at.setDate(at.getDate()+1);
    list.push({id:list.length+1,title:'Tyre inspection due',body:v.reg+(v.code?' ('+v.code+')':''),schedule:{at,allowWhileIdle:true}})}
  list.sort((a,b)=>a.schedule.at-b.schedule.at);if(list.length)await N.schedule({notifications:list.slice(0,60)})}
setTimeout(()=>planReminders(true).catch(console.error),6000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)planReminders().catch(console.error)});

async function waReport(id){const i=await DB.get('inspections',id),v=x=>x??'-';
  const rows=i.entries.map(e=>[e.positionLabel,e.tyreId,e.brand+' '+e.size,v(e.treadCurrent),v(e.pressure),v(e.condition)]);
  await shareFile('inspection-'+i.id+'.pdf',pdfOf('Inspection '+i.id+' - '+i.vehicleReg,String(i.dateTime||'').replace('T',' ')+' by '+(i.inspector||'-')+(i.remarks?' - '+i.remarks:''),['Position','Tyre','Brand / size','Tread mm','PSI','Condition'],rows),'application/pdf',true)}
const inspViewBase=inspView;
inspView=async id=>{await inspViewBase(id);const i=await DB.get('inspections',id);if(i&&i.status==='Completed')$('#view').insertAdjacentHTML('afterbegin',`<button class="btn" onclick="waReport('${i.id}')">WhatsApp Report (PDF)</button>`)};

const vDetailBase=vDetail;
vDetail=async id=>{await vDetailBase(id);const v=await DB.get('vehicles',id);if(!v)return;
  const ty=await DB.all('tyres'),fts=await DB.all('fitments'),vs=await DB.all('vehicles'),ins=await DB.all('inspections'),name=t=>esc((t.noSerial?t.id:t.serial||t.id)+' · '+(t.brand||'')+' '+(t.size||''));
  const free=ty.filter(t=>!t.vehicleId&&['New','Spare'].includes(t.status)),sp=free.find(t=>t.stepneyOf===v.id);
  const fc=ty.filter(t=>t.vehicleId===v.id).map(t=>{const w=wearOf(t,lifeOf(t,fts,vs),ins),sd=stdFor(t.size),min=sd&&hasV(sd.minTread)?+sd.minTread:null;
    let r='2 reading / initial tread chahiye';if(min==null)r='Settings mein minimum tread set karein';else if(w&&w.rate>0){const km=Math.max(0,(w.last.tread-min)/w.rate*1000);r='lagbhag '+Math.round(km).toLocaleString('en-IN')+' KM (aakhri check se)'}
    return`<div style="padding:4px 0"><b>${name(t)}</b><div class="mut">${r}</div></div>`}).join('');
  $('#view').insertAdjacentHTML('beforeend',`<div class="card" id="stp"><h3>Stepney</h3><div>${sp?name(sp)+' · '+(sp.currentTread??'-')+' mm':'Koi stepney set nahi hai'}</div><select id="sps"><option value="">Stepney nahi</option>${free.filter(t=>!t.stepneyOf||t===sp||!vs.some(x=>x.id===t.stepneyOf)).map(t=>`<option value="${t.id}"${t===sp?' selected':''}>${name(t)}</option>`).join('')}</select><button class="btn sec" id="spb">Save stepney</button></div><div class="card"><h3>Tread forecast</h3>${fc||'Koi tyre fitted nahi hai'}</div>`);
  const mark=[...document.querySelectorAll('#view text,#view span,#view div')].find(e=>!e.children.length&&/^\s*stepney\s*$/i.test(e.textContent));
  if(mark){if(sp)mark.textContent=sp.noSerial?sp.id:sp.serial||sp.id;mark.onclick=()=>$('#stp').scrollIntoView()}
  $('#spb').onclick=async()=>{const pick=$('#sps').value;try{for(const t of ty)if(t.stepneyOf===v.id||t.id===pick){t.stepneyOf=t.id===pick?v.id:null;if(t.id===pick)t.status='Spare';await DB.put('tyres',t)}toast('Stepney saved');vDetail(v.id)}catch(e){toast(e.message)}}};

/* Part 2: QR sticker aur retread tracking */
const addScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('QR ke liye pehli baar internet chahiye'));document.head.appendChild(s)});
async function qrSticker(id){try{const v=await DB.get('vehicles',id);
  const site=(prompt('Aapki ThreadIQ website ka link (https://...)',localStorage.getItem('tiq_site')||'')||'').trim().split('#')[0];if(!/^https:\/\/./.test(site))return toast('Sahi https link daalein');localStorage.setItem('tiq_site',site);
  if(!window.qrcode)await addScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js');
  const q=qrcode(0,'M');q.addData(site+'#vehicle/'+v.id);q.make();const n=q.getModuleCount(),m=10,c=document.createElement('canvas');c.width=(n+8)*m;c.height=c.width+70;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#000';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect((k+4)*m,(r+4)*m,m,m);
  g.font='bold 30px sans-serif';g.textAlign='center';g.fillText(v.reg+(v.code?' ('+v.code+')':''),c.width/2,c.width+30,c.width-20);
  await shareFile('qr-'+v.id+'.png',c.toDataURL('image/png').split(',')[1],'image/png',true)}catch(e){toast(e.message)}}
const vDetailP1=vDetail;
vDetail=async id=>{await vDetailP1(id);if(await DB.get('vehicles',id))$('#view').insertAdjacentHTML('beforeend',`<button class="btn sec" onclick="qrSticker('${id}')">QR Sticker</button>`)};

const tyreViewBase=tyreView;
tyreView=async id=>{await tyreViewBase(id);const t=await DB.get('tyres',id);if(!t)return;const L=t.retreads||[],open=L.find(r=>!r.back),inp=(i,l,type)=>`<label>${l}</label><input id="${i}" type="${type}">`;
  let form='<div class="mut">Retread par bhejne ke liye tyre pehle vehicle se utarein.</div>';
  if(open)form=inp('rb','Wapsi ki date','date')+inp('rc','Final cost','number')+inp('rt','Naya tread (mm)','number')+'<button class="btn" id="rs">Wapas aaya</button>';
  else if(!t.vehicleId&&t.status!=='Scrapped')form=inp('rv','Vendor','text')+inp('rd','Bhejne ki date','date')+inp('rc','Andaazan cost','number')+'<button class="btn sec" id="rs">Retread par bhejo</button>';
  $('#view').insertAdjacentHTML('beforeend',`<div class="card"><h3>Retread</h3>${L.map(r=>`<div>${esc(r.vendor)}: ${r.sent} se ${r.back||'abhi bahar'} · ₹${r.cost||0}</div>`).join('')}${form}</div>`);
  const b=$('#rs');if(b)b.onclick=async()=>{const val=i=>$('#'+i).value.trim();try{
    if(open){if(!val('rb')||val('rb')<open.sent||!(+val('rt')>0))return toast('Sahi wapsi date aur naya tread daalein');open.back=val('rb');if(val('rc'))open.cost=+val('rc');t.currentTread=+val('rt');t.status='Spare'}
    else{if(!val('rv')||!val('rd'))return toast('Vendor aur date daalein');t.retreads=[...L,{vendor:val('rv'),sent:val('rd'),cost:+val('rc')||0,back:null}];t.status='Under Repair';t.stepneyOf=null}
    await DB.put('tyres',t);toast('Saved');tyreView(t.id)}catch(e){toast(e.message)}}};
