/* Part 1: bulk import from CSV (vehicles; tyres with optional fitment history). Checks everything first, imports only after you confirm, and keeps a safety copy for Undo. */
const nrm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function parseCSV(text){text=String(text).replace(/^\ufeff/,'');const first=text.split(/\r?\n/)[0]||'',delim=[',',';','\t'].map(d=>[d,first.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0],rows=[];let row=[],cur='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}else if(c==='"')q=true;else if(c===delim){row.push(cur);cur=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cur);cur='';if(row.some(x=>x.trim()!==''))rows.push(row);row=[]}else cur+=c}
  row.push(cur);if(row.some(x=>x.trim()!==''))rows.push(row);return rows}
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function ymd(y,m,d){if(m<1||m>12||d<1||d>31)return null;const t=new Date(Date.UTC(y,m-1,d));return t.getUTCMonth()!==m-1?null:`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`}
function parseDate(s){s=String(s||'').trim();if(!s)return'';let m;if(m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))return ymd(+m[1],+m[2],+m[3]);
  if(m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/)){let y=+m[3];if(y<100)y+=2000;return ymd(y,+m[2],+m[1])}
  if(m=s.match(/^(\d{1,2})[ \-]([A-Za-z]{3})[A-Za-z]*[ \-,]*(\d{2,4})$/)){let y=+m[3];if(y<100)y+=2000;const mo=MON[m[2].toLowerCase()];return mo?ymd(y,mo,+m[1]):null}return null}
const numIn=s=>{s=String(s??'').replace(/[₹,\s]|rs\.?/gi,'');return s===''?null:(isNaN(+s)?NaN:+s)};
const ALI={v:{reg:['registration','registrationnumber','registrationno','regno','reg','vehicleno','vehiclenumber','number'],code:['vehiclecode','code','fleetcode','equipmentcode'],make:['make','manufacturer'],model:['model'],vtype:['type','vehicletype'],wheels:['wheels','numberofwheels','nowheels','wheelcount'],axles:['axles','axleconfig','axlelayout'],chassis:['chassis','chassisno','chassisnumber'],location:['location','deploymentlocation','site'],company:['company','contractor','companycontractor'],odo:['odometerkm','odometer','km','kmreading','initialodometer'],hours:['enginehours','hours','hrs','hourmeter'],regdate:['registrationdate','dateofregistration','regdate']},
 t:{serial:['serial','serialno','serialnumber','tyreno','tyrenumber','tyreserial','tyrecode'],brand:['brand','manufacturer','make'],model:['model','tyremodel'],size:['size','tyresize'],construction:['construction','type'],ply:['ply','plyrating'],pattern:['treadpattern','pattern'],purchasedate:['purchasedate','dateofpurchase'],price:['price','purchaseprice','cost'],initialtread:['initialtread','initialtreadmm','initialtreaddepth'],status:['status'],vehicle:['vehicle','vehicleno','vehiclenumber','vehicleregistration','registration','reg','vehiclecode'],position:['position','tyreposition'],fitteddate:['fitteddate','fitdate','fitmentdate','installationdate','datefitted'],fitkm:['fitkm','fittedkm','kmatfit','kmfitted','fitmentkm'],fithours:['fithours','fittedhours','hoursatfit'],removeddate:['removeddate','removaldate','dateremoved'],removekm:['removekm','removedkm','kmatremoval','kmremoved'],removehours:['removehours','removedhours','hoursatremoval'],removereason:['removereason','removalreason','reason'],scrapvalue:['scrapvalue','salvage','resalevalue']}};
const mapCols=(head,al)=>{const hn=head.map(nrm),idx={};for(const k in al){const i=hn.findIndex(h=>al[k].includes(h));if(i>=0)idx[k]=i}return idx};
const rowObj=(r,idx)=>{const o={};for(const k in idx)o[k]=String(r[idx[k]]??'').trim();return o};
const isExample=r=>/^example/i.test(String(r.find(x=>String(x).trim())||'').trim());
const STAT=['New','In-Service','Removed','Spare','Under Repair','Scrapped'],statOf=s=>STAT.find(x=>nrm(x)===nrm(s))||null;
function resolvePos(v,txt){const n=nrm(txt);return buildLayout(v.axles).find(p=>nrm(p.id)===n||nrm(p.label)===n)||null}

function planVehicles(rows,existing){const idx=mapCols(rows[0],ALI.v),miss=['reg','make'].filter(k=>idx[k]==null).map(k=>({reg:'Registration',make:'Make'})[k]);if(idx.wheels==null&&idx.axles==null)miss.push('Wheels');if(miss.length)return{fatal:'Missing column(s): '+miss.join(', ')};
  const regs=new Set(existing.map(v=>normReg(v.reg))),codes=new Set(existing.filter(v=>v.code).map(v=>normReg(v.code))),ok=[],errors=[],skipped=[];
  rows.slice(1).forEach((r,i)=>{const n=i+2;if(isExample(r)||!r.some(x=>String(x).trim()))return;const o=rowObj(r,idx),E=m=>errors.push({row:n,msg:m,cells:r}),reg=o.reg.toUpperCase();
    if(!reg)return E('Registration is empty');if(regs.has(normReg(reg)))return skipped.push({row:n,msg:`${reg} already exists - skipped`});if(!o.make)return E('Make is empty');
    if(o.code&&codes.has(normReg(o.code)))return E(`Vehicle code ${o.code} is already used`);
    let axles=null;if(o.axles){axles=o.axles.toUpperCase().split(/[^SD]+/).filter(Boolean);if(!axles.length||!/^[SD\s,\-\/]+$/i.test(o.axles))return E('Axles must be S (single) and D (dual), like S-D-D')}
    const w=o.wheels?numIn(o.wheels):null;if(w!=null&&isNaN(w))return E('Wheels must be a number');
    if(!axles){if(w==null)return E('Wheels is empty');if(!PRESETS[w])return E(`${w} wheels is not a standard layout (use 4, 6, 10, 12, 14 or 18, or fill Axles)`);axles=[...PRESETS[w]]}
    else if(w!=null&&w!==wheelsOf(axles))return E(`Wheels (${w}) does not match Axles (${wheelsOf(axles)} wheels)`);
    const odo=numIn(o.odo),hrs=numIn(o.hours);if(isNaN(odo)||isNaN(hrs)||(odo!=null&&odo<0)||(hrs!=null&&hrs<0))return E('Odometer / Engine Hours must be numbers');
    const rd=parseDate(o.regdate);if(rd===null)return E('Registration Date is not a valid date');
    const cat=axles.length&&!o.axles?({4:'car',6:'t6',10:'t10',12:'h12',14:'h14',18:'h18'}[wheelsOf(axles)]||'custom'):'custom';
    regs.add(normReg(reg));if(o.code)codes.add(normReg(o.code));
    ok.push({row:n,rec:{reg,code:o.code,make:o.make,model:o.model,category:cat,axles,wheels:wheelsOf(axles),vtype:o.vtype,chassis:o.chassis,location:o.location,company:o.company,photo:'',odo:odo||0,hours:hrs||0,regDate:rd||''}})});
  return{kind:'vehicles',ok,errors,skipped,cols:rows[0]}}

function planTyres(rows,vehicles,tyres,fitments){const idx=mapCols(rows[0],ALI.t),miss=['brand','size'].filter(k=>idx[k]==null).map(k=>({brand:'Brand',size:'Size'})[k]);if(miss.length)return{fatal:'Missing column(s): '+miss.join(', ')};
  const ids=new Set(tyres.map(t=>t.id.toUpperCase())),errors=[],skipped=[],byKey=new Map(),list=[],occupied=new Set(fitments.filter(f=>!f.toDate).map(f=>f.vehicleId+'|'+f.positionId)),vMatch=s=>vehicles.find(v=>normReg(v.reg)===normReg(s)||(v.code&&normReg(v.code)===normReg(s)));
  rows.slice(1).forEach((r,i)=>{const n=i+2;if(isExample(r)||!r.some(x=>String(x).trim()))return;const o=rowObj(r,idx);let tp=null;
    const E=m=>{errors.push({row:n,msg:m,cells:r});if(tp)tp.bad=n},ser=o.serial?cleanSerial(o.serial):'';
    if(o.serial&&!ser)return E('Serial number has no usable characters');
    if(ser){if(ids.has(ser))return skipped.push({row:n,msg:`Serial ${ser} is already in the app - skipped`});tp=byKey.get(ser)||null}
    const cont=!!tp;
    if(!cont){if(!o.brand)return E('Brand is empty');if(!o.size)return E('Size is empty');
      const pd=parseDate(o.purchasedate),pr=numIn(o.price),it=numIn(o.initialtread),sv=numIn(o.scrapvalue),st=o.status?statOf(o.status):'New';
      if(pd===null)return E('Purchase Date is not a valid date');if([pr,it,sv].some(x=>x!=null&&(isNaN(x)||x<0)))return E('Price / Initial Tread / Scrap Value must be numbers');if(!st)return E(`Status "${o.status}" is not valid (New, In-Service, Removed, Spare, Under Repair, Scrapped)`);
      const cn=o.construction?['Radial','Bias'].find(x=>nrm(x)===nrm(o.construction)):'';if(o.construction&&!cn)return E('Construction must be Radial or Bias');
      tp={serial:ser,brand:o.brand,model:o.model,size:o.size,construction:cn||'',ply:o.ply,pattern:o.pattern,purchaseDate:pd||'',price:pr,salvage:sv,initialTread:it,status:st,fits:[],rows:[n]};list.push(tp);if(ser)byKey.set(ser,tp)}
    else{tp.rows.push(n);if(o.status){const st=statOf(o.status);if(!st)return E(`Status "${o.status}" is not valid`);tp.status=st}}
    if(!o.vehicle){if(cont)E('This extra row for the same serial has no Vehicle');return}
    const v=vMatch(o.vehicle);if(!v)return E(`Vehicle "${o.vehicle}" not found. Add the vehicle first (Vehicles CSV or Add Vehicle)`);
    if(!o.position)return E('Position is empty');const pos=resolvePos(v,o.position);if(!pos)return E(`Position "${o.position}" not found on ${v.reg}. Use a code like ${buildLayout(v.axles)[0].id} or a name like "${buildLayout(v.axles)[0].label}"`);
    const fd=parseDate(o.fitteddate);if(!fd)return E('Fitted Date is empty or not a valid date (use 2026-10-15 or 15/10/2026)');
    const fk=numIn(o.fitkm);if(fk==null||isNaN(fk)||fk<0)return E('Fit KM is empty or not a number');const fh=numIn(o.fithours);if(isNaN(fh)||(fh!=null&&fh<0))return E('Fit Hours must be a number');
    const td=parseDate(o.removeddate);if(td===null)return E('Removed Date is not a valid date');let tk=null,th=null;
    if(td){if(td<fd)return E('Removed Date is before the Fitted Date');tk=numIn(o.removekm);if(tk==null||isNaN(tk))return E('Remove KM is empty or not a number');if(tk<fk)return E('Remove KM is lower than Fit KM');th=numIn(o.removehours);if(isNaN(th))return E('Remove Hours must be a number');if(th!=null&&fh!=null&&th<fh)return E('Remove Hours is lower than Fit Hours')}
    else{const key=v.id+'|'+pos.id;if(occupied.has(key))return E(`Position ${pos.label} on ${v.reg} is already taken by another tyre`);occupied.add(key)}
    tp.fits.push({row:n,vehicleId:v.id,positionId:pos.id,fromDate:fd,fromKm:fk,fromHours:fh,toDate:td||null,toKm:td?tk:null,toHours:td?th:null,reason:td?(o.removereason||''):''})});
  const out=[];for(const tp of list){tp.fits.sort((a,b)=>a.fromDate.localeCompare(b.fromDate));if(!tp.bad)for(let k=0;k<tp.fits.length-1;k++){const a=tp.fits[k],b=tp.fits[k+1];if(!a.toDate){errors.push({row:b.row,msg:'This tyre is still fitted in an earlier row, so it cannot be fitted again',cells:[]});tp.bad=b.row;break}if(a.toDate>b.fromDate){errors.push({row:b.row,msg:'Fitment dates overlap with the previous row of this tyre',cells:[]});tp.bad=b.row;break}}
    if(tp.bad){tp.rows.filter(x=>x!==tp.bad).forEach(x=>skipped.push({row:x,msg:`Part of tyre ${tp.serial||'(no serial)'} that has an error in row ${tp.bad} - not imported`}))}else out.push(tp)}
  return{kind:'tyres',ok:out,errors,skipped,cols:rows[0]}}

async function applyVehicles(plan){let n=0;for(const p of plan.ok){const id=await DB.nextId('VH',4);await DB.put('vehicles',{id,...p.rec,active:true,created:new Date().toISOString(),createdBy:prof().name});n++}return`${n} vehicle${n===1?'':'s'} added`}
async function applyTyres(plan){const vs=await DB.all('vehicles'),vm={},hi={};vs.forEach(v=>vm[v.id]=v);let nt=0,nf=0;
  for(const p of plan.ok){const id=p.serial||await randomCode(),last=p.fits[p.fits.length-1],open=last&&!last.toDate,
      t={id,brand:p.brand,model:p.model,size:p.size,construction:p.construction,ply:p.ply,serial:p.serial||'NOT FOUND',noSerial:!p.serial,pattern:p.pattern,purchaseDate:p.purchaseDate,price:p.price,salvage:p.salvage,initialTread:p.initialTread,installDate:p.fits[0]?p.fits[0].fromDate:'',vehicleId:null,positionId:null,
        status:open?'In-Service':(p.fits.length&&['New','In-Service'].includes(p.status)?'Removed':p.status),condition:'',created:new Date().toISOString(),createdBy:prof().name,history:[]};
    addEvent(t,'Created','Imported from CSV'+(p.serial?'':' (no serial, random code '+id+')'),p.purchaseDate||undefined);
    for(const f of p.fits){const v=vm[f.vehicleId];await DB.put('fitments',{id:await DB.nextId('FT',5),tyreId:id,vehicleId:f.vehicleId,positionId:f.positionId,fromDate:f.fromDate,fromKm:f.fromKm,fromHours:f.fromHours,toDate:f.toDate,toKm:f.toKm,toHours:f.toHours,reason:f.reason});nf++;
      addEvent(t,'Fitted',`Fitted on ${v.reg} – ${posLabel(v,f.positionId)} at ${f.fromKm} KM`,f.fromDate);if(f.toDate)addEvent(t,'Removed',`Removed from ${v.reg} – ${posLabel(v,f.positionId)} at ${f.toKm} KM${f.reason?'. Reason: '+f.reason:''}`,f.toDate);
      const h=hi[f.vehicleId]||(hi[f.vehicleId]={km:0,h:0});h.km=Math.max(h.km,f.fromKm,f.toKm||0);h.h=Math.max(h.h,f.fromHours||0,f.toHours||0)}
    if(t.status==='Scrapped')addEvent(t,'Scrapped','Marked as scrapped (imported)',(last&&last.toDate)||undefined);
    if(open){t.vehicleId=last.vehicleId;t.positionId=last.positionId}await DB.put('tyres',t);nt++}
  for(const vid in hi){const v=vm[vid];let ch=false;if(v.odo<hi[vid].km){v.odo=hi[vid].km;ch=true}if(v.hours<hi[vid].h){v.hours=hi[vid].h;ch=true}if(ch)await DB.put('vehicles',v)}
  return`${nt} tyre${nt===1?'':'s'} added with ${nf} fitment record${nf===1?'':'s'}`}

const VT_HEAD=['Registration','Vehicle Code','Make','Model','Type','Wheels','Axles','Chassis','Location','Company','Odometer KM','Engine Hours','Registration Date'],
 VT_EX=[['EXAMPLE-MH33T0010','DT-12','BharatBenz','2825','Tipper','10','','','Bokaro','Your Company','123458','12335','2022-05-10'],['EXAMPLE-MH33T0011','','Mahindra','BSiv','Truck','','S-D','','','','5000','','15/10/2023']],
 TY_HEAD=['Serial','Brand','Model','Size','Construction','Ply','Tread Pattern','Purchase Date','Price (₹)','Initial Tread','Status','Vehicle','Position','Fitted Date','Fit KM','Fit Hours','Removed Date','Remove KM','Remove Hours','Remove Reason','Scrap Value'],
 TY_EX=[['EXAMPLE-S1','MRF','','11.00-20','Radial','16PR','','2026-08-20','45000','16','','MH33T0010','Front Left','2026-09-01','1000','50','','','','',''],['EXAMPLE-S2','Apollo','','11.00-20','Radial','16PR','','2026-01-10','42000','16','Scrapped','MH33T0010','A1-R','2026-02-01','800','40','2026-06-15','31000','1900','Tread Wear','3000'],['EXAMPLE-S2','','','','','','','','','','Scrapped','MH33T0011','2nd Axle Left Outer','2026-07-01','500','20','2026-10-10','9000','300','Worn out',''],['','CEAT','','10.00R20','','','','2026-11-01','38000','15','Spare','','','','','','','','','','']];
let impKind='vehicles',impPlan=null,impName='';
function importView(){impPlan=null;$('#view').innerHTML=`<h2>Bulk Import</h2><div class="card"><div class="mut">Add many vehicles or tyres at once. Fill the template in Excel or Google Sheets, save it as CSV, then pick it here. Nothing is saved until you confirm, and a safety copy of your data is kept so you can undo.</div>
  <button class="btn sec" style="margin-top:10px" onclick="impTemplate('vehicles')">Download Vehicles template</button><button class="btn sec" onclick="impTemplate('tyres')">Download Tyres template</button>
  <div class="mut" style="margin-top:10px">Rows that start with EXAMPLE are ignored. Import <b>vehicles first</b>, then tyres. For a tyre's history, use one row per fitment with the same serial, oldest first. Dates: 2026-10-15 or 15/10/2026. Amounts in rupees.</div></div>
  <div class="card"><label>What are you importing?</label><select id="ik"><option value="vehicles" ${impKind==='vehicles'?'selected':''}>Vehicles</option><option value="tyres" ${impKind==='tyres'?'selected':''}>Tyres (with fitment history)</option></select><label>CSV file</label><input type="file" id="ifile" accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel,text/plain"></div><div id="ipv"></div>`;
  $('#ik').onchange=e=>{impKind=e.target.value;impPlan=null;$('#ipv').innerHTML=''};
  $('#ifile').onchange=async e=>{const f=e.target.files[0];if(!f)return;impName=f.name;try{impPlan=await buildPlan(impKind,await f.text());showPlan()}catch(x){$('#ipv').innerHTML=`<div class="card" style="color:var(--bad)">${esc(x.message)}</div>`}}}
function impTemplate(k){const h=k==='vehicles'?VT_HEAD:TY_HEAD,r=k==='vehicles'?VT_EX:TY_EX;shareFile(`threadiq-${k}-template.csv`,csvOf(h,r),'text/csv')}
async function buildPlan(kind,text){const rows=parseCSV(text);if(rows.length<2)throw new Error('The file has no data rows. Check that it is a CSV with a header row.');
  const p=kind==='vehicles'?planVehicles(rows,await DB.all('vehicles')):planTyres(rows,await DB.all('vehicles'),await DB.all('tyres'),await DB.all('fitments'));if(p.fatal)throw new Error(p.fatal+'. Download the template to see the columns.');return p}
function showPlan(){const p=impPlan,n=p.ok.length,fits=p.kind==='tyres'?p.ok.reduce((a,t)=>a+t.fits.length,0):0;
  const lst=(a,c)=>a.slice(0,40).map(x=>`<div style="padding:5px 0;border-bottom:1px solid #1b3f70"><b>Row ${x.row}</b> <span class="mut" style="color:${c}">${esc(x.msg)}</span></div>`).join('')+(a.length>40?`<div class="mut">…and ${a.length-40} more</div>`:'');
  $('#ipv').innerHTML=`<div class="card"><h3 style="margin-top:0">Check result · ${esc(impName)}</h3><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center"><div><b style="font-size:1.5rem;color:var(--ok)">${n}</b><div class="mut">Ready to add${fits?` (${fits} fitments)`:''}</div></div><div><b style="font-size:1.5rem;color:var(--warn)">${p.skipped.length}</b><div class="mut">Skipped</div></div><div><b style="font-size:1.5rem;color:var(--bad)">${p.errors.length}</b><div class="mut">Errors</div></div></div>
  ${n?`<button class="btn" style="margin-top:12px" onclick="doImport()">Import ${n} ${p.kind==='vehicles'?'vehicle':'tyre'}${n===1?'':'s'}</button>`:'<div class="mut" style="margin-top:10px">Nothing to import yet. Fix the errors and choose the file again.</div>'}
  ${p.errors.length?`<button class="btn sec" style="margin-top:8px" onclick="impErrCsv()">Download the error rows (CSV)</button>`:''}</div>
  ${p.errors.length?`<h3>Errors (these rows are not imported)</h3><div class="card">${lst(p.errors,'var(--bad)')}</div>`:''}${p.skipped.length?`<h3>Skipped</h3><div class="card">${lst(p.skipped,'var(--warn)')}</div>`:''}`}
function impErrCsv(){const p=impPlan,w=Math.max(p.cols.length,...p.errors.map(e=>e.cells.length));shareFile(`threadiq-import-errors-${localISO().slice(0,10)}.csv`,csvOf(['Row','Problem',...p.cols],p.errors.map(e=>[e.row,e.msg,...e.cells])),'text/csv')}
async function doImport(){const p=impPlan;if(!p||!p.ok.length)return;if(!confirm(`Import ${p.ok.length} ${p.kind}? A safety copy of your current data is saved first, so you can undo it from Settings.`))return;
  try{await DB.snapshot('Before CSV import ('+impName+')');const msg=p.kind==='vehicles'?await applyVehicles(p):await applyTyres(p);impPlan=null;if(typeof logAct==='function')logAct('Bulk import: '+msg);
    $('#ipv').innerHTML=`<div class="card" style="border-left:5px solid var(--ok)"><b>Import done</b><div>${esc(msg)}</div><div class="mut" style="margin-top:6px">Wrong import? Open Settings and use Undo (Safety Copy).</div><button class="btn" style="margin-top:10px" onclick="go('${p.kind==='vehicles'?'vehicles':'inventory'}')">${p.kind==='vehicles'?'See Vehicles':'See Tyre Inventory'}</button></div>`;toast('Import complete')}catch(x){toast('Import failed: '+x.message)}}
