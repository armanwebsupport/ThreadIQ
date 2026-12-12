/* ThreadIQ v2 - Data Access Layer: validation, transactions, record management.
   The screens and the business logic never write to the database directly; every save passes through DAL.check (one record) and DAL.verify (the whole transaction). */
const VC={};   /* vehicle id -> {reg, code, gone}: lets every screen show vehicle number + code, even for deleted vehicles */
async function loadVC(){try{for(const k in VC)delete VC[k];for(const v of await DB.all('vehicles'))VC[v.id]={reg:v.reg,code:v.code||''};for(const m of await DB.all('meta'))if(String(m.key).startsWith('delv_'))VC[m.key.slice(5)]={reg:m.reg,code:m.code||'',gone:true}}catch(e){}}
const vTxt=v=>v?(v.reg||'')+(v.code?' · '+v.code:''):'';
const vTxtId=(id,reg)=>{const c=VC[id];return c?vTxt(c):(reg||id||'')};
const vLabelId=(id,reg)=>esc(vTxtId(id,reg));
const vCodeOfReg=reg=>{const n=String(reg||'').toUpperCase().replace(/[^A-Z0-9]/g,'');for(const k in VC)if(String(VC[k].reg).toUpperCase().replace(/[^A-Z0-9]/g,'')===n)return VC[k].code||'';return''};
/* ---------- one spelling per name: "mrf", "MRF" and "Mrf" are the same brand ----------
   The first spelling that exists in your data (or in the brand list) wins; everything saved later is changed to it. */
const CANON={brand:{},model:{},size:{},pattern:{},vmake:{},vmodel:{}};
const ckey=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const smartCase=(f,v)=>{v=String(v||'').trim().replace(/\s+/g,' ');if(!v)return v;if(f==='size')return v.toUpperCase();if(v!==v.toLowerCase()&&v!==v.toUpperCase())return v;
  const title=t=>t.toLowerCase().replace(/(^|[\s\-\/])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
  if(f==='brand'||f==='vmake')return v.length<=4?v.toUpperCase():title(v);return /\d/.test(v)?v.toUpperCase():title(v)};
function canonVal(f,v){if(v==null||String(v).trim()==='')return v;const k=ckey(v),m=CANON[f];if(!m[k])m[k]=smartCase(f,v);return m[k]}
async function loadCanon(){for(const f in CANON)for(const k in CANON[f])delete CANON[f][k];
  if(typeof BRANDS!=='undefined')BRANDS.filter(b=>b!=='Other').forEach(b=>{CANON.brand[ckey(b)]=b});
  const cnt={},add=(f,v)=>{if(!v)return;const k=ckey(v),t=((cnt[f]=cnt[f]||{})[k]=cnt[f][k]||{});t[v]=(t[v]||0)+1};
  for(const t of await DB.all('tyres')){add('brand',t.brand);add('model',t.model);add('size',t.size);add('pattern',t.pattern)}
  for(const t of await DB.all('tyreModels')){add('brand',t.brand);add('model',t.model);add('size',t.size);add('pattern',t.pattern)}
  for(const v of await DB.all('vehicles')){add('vmake',v.make);add('vmodel',v.model)}
  for(const f in cnt)for(const k in cnt[f]){if(CANON[f][k])continue;const best=Object.entries(cnt[f][k]).sort((a,b)=>b[1]-a[1]||(b[0]===smartCase(f,b[0])?1:0)-(a[0]===smartCase(f,a[0])?1:0))[0][0];CANON[f][k]=f==='size'?best.toUpperCase():best}}
const TFIELDS=[['brand','brand'],['model','model'],['size','size'],['pattern','pattern']],VFIELDS=[['make','vmake'],['model','vmodel']];
/* one-time clean-up of data saved earlier with different capital / small letters; force=true after a restore */
async function normalizeData(force){try{if(!force){const f=await DB.get('meta','norm_v1');if(f)return}await loadCanon();const fix=(o,fl)=>{let ch=false;for(const [k,c] of fl)if(o[k]){const n=canonVal(c,o[k]);if(n!==o[k]){o[k]=n;ch=true}}return ch};
  await DB.tx(['tyreModels','replacements','inspections'],async x=>{const at=new Date().toISOString(),mark=async(s,r)=>{await x.putRaw(s,r);await x.putRaw('outbox',{id:s+'|'+r.id,store:s,rid:r.id,op:'put',at})};
    for(const t of await x.all('tyres'))if(fix(t,TFIELDS))await mark('tyres',t);for(const t of await x.all('tyreModels'))if(fix(t,TFIELDS))await mark('tyreModels',t);for(const v of await x.all('vehicles'))if(fix(v,VFIELDS))await mark('vehicles',v);
    for(const r of await x.all('replacements')){let c=false;for(const [k,f] of [['oldBrand','brand'],['newBrand','brand'],['oldSize','size'],['newSize','size']])if(r[k]){const n=canonVal(f,r[k]);if(n!==r[k]){r[k]=n;c=true}}if(c)await mark('replacements',r)}
    for(const i of await x.all('inspections')){let c=false;for(const e of i.entries||[]){if(e.brand){const n=canonVal('brand',e.brand);if(n!==e.brand){e.brand=n;c=true}}if(e.size){const n=canonVal('size',e.size);if(n!==e.size){e.size=n;c=true}}}if(c)await mark('inspections',i)}
    await x.putRaw('meta',{key:'norm_v1',at})})}catch(e){console.error('normalize',e)}}
const brandList=()=>[...new Set([...(typeof BRANDS!=='undefined'?BRANDS:[]),...Object.values(CANON.brand)])];
const DAL={
  async check(x,s,v){
    if(!v)throw new Error('Nothing to save');
    if(s==='vehicles'){
      for(const [k,c] of VFIELDS)if(v[k])v[k]=canonVal(c,v[k]);if(!v.id)throw new Error('Vehicle has no ID');if(!String(v.reg||'').trim())throw new Error('Vehicle registration number is required');
      if(!Array.isArray(v.axles)||!v.axles.length)throw new Error('Vehicle needs an axle layout');
      const old=await x.get('vehicles',v.id),regCh=!old||normReg(old.reg)!==normReg(v.reg),codeCh=v.code&&(!old||normReg(old.code||'')!==normReg(v.code));
      if(regCh||codeCh){for(const o of await x.all('vehicles')){if(o.id===v.id)continue;
        if(regCh&&normReg(o.reg)===normReg(v.reg))throw new Error(`Vehicle number ${v.reg} is already registered${o.active===false?' (it is in Archived vehicles: restore it or delete it first)':''}`);
        if(codeCh&&o.code&&normReg(o.code)===normReg(v.code))throw new Error(`Vehicle code ${v.code} is already used by ${o.reg}`)}}}
    else if(s==='tyres'){for(const [k,c] of TFIELDS)if(v[k])v[k]=canonVal(c,v[k]);if(!v.id)throw new Error('Tyre has no code');if(v.status&&typeof STATUSES!=='undefined'&&!STATUSES.includes(v.status))throw new Error('Unknown tyre status: '+v.status);if(v.vehicleId&&!v.positionId)throw new Error('A fitted tyre needs a position')}
    else if(s==='tyreModels'){for(const [k,c] of TFIELDS)if(v[k])v[k]=canonVal(c,v[k]);
      if(!String(v.brand||'').trim())throw new Error('Brand is required');if(!String(v.size||'').trim())throw new Error('Tyre size is required');
      const key=m=>[m.brand,m.model,m.size,m.pattern].map(a=>String(a||'').toLowerCase().replace(/\s+/g,'')).join('|'),k=key(v);
      for(const o of await x.all('tyreModels'))if(o.id!==v.id&&key(o)===k)throw new Error('This tyre is already in the Tyre Library ('+o.id+')');
      for(const f of['price','initialTread'])if(v[f]!=null&&v[f]!==''&&(isNaN(+v[f])||+v[f]<0))throw new Error('Price / tread must be a number')}
  },
  /* runs after all writes of a transaction: no two tyres on one wheel position, and every position must exist on the vehicle */
  async verify(x,touched){
    const tl=touched.filter(([s,v,op])=>s==='tyres'&&op==='put'&&v.vehicleId);if(!tl.length)return;
    for(const vid of[...new Set(tl.map(([,v])=>v.vehicleId))]){const veh=await x.get('vehicles',vid);if(!veh)throw new Error('The vehicle for this tyre does not exist');
      const lay=buildLayout(veh.axles).map(p=>p.id),on=await x.byVehicle(vid),at={};on.forEach(t=>{if(t.positionId)(at[t.positionId]=at[t.positionId]||[]).push(t.id)});
      for(const [,t] of tl.filter(([,v])=>v.vehicleId===vid)){if(!lay.includes(t.positionId))throw new Error(`Position ${t.positionId} does not exist on ${vTxt(veh)}`);
        const who=at[t.positionId]||[];if(who.length>1)throw new Error(`${posLabel(veh,t.positionId)} on ${vTxt(veh)} is already taken by ${who.find(i=>i!==t.id)}`)}}
  },
  tx:(names,fn)=>DB.tx(names,fn),
  save:(s,v)=>DB.put(s,v),
  remove:(s,k)=>DB.del(s,k)
};
