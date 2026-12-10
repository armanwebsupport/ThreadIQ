/* ThreadIQ v2 - Data Access Layer: validation, transactions, record management.
   The screens and the business logic never write to the database directly; every save passes through DAL.check (one record) and DAL.verify (the whole transaction). */
const VC={};   /* vehicle id -> {reg, code, gone}: lets every screen show vehicle number + code, even for deleted vehicles */
async function loadVC(){try{for(const k in VC)delete VC[k];for(const v of await DB.all('vehicles'))VC[v.id]={reg:v.reg,code:v.code||''};for(const m of await DB.all('meta'))if(String(m.key).startsWith('delv_'))VC[m.key.slice(5)]={reg:m.reg,code:m.code||'',gone:true}}catch(e){}}
const vTxt=v=>v?(v.reg||'')+(v.code?' · '+v.code:''):'';
const vTxtId=(id,reg)=>{const c=VC[id];return c?vTxt(c):(reg||id||'')};
const vLabelId=(id,reg)=>esc(vTxtId(id,reg));
const vCodeOfReg=reg=>{const n=String(reg||'').toUpperCase().replace(/[^A-Z0-9]/g,'');for(const k in VC)if(String(VC[k].reg).toUpperCase().replace(/[^A-Z0-9]/g,'')===n)return VC[k].code||'';return''};
const DAL={
  async check(x,s,v){
    if(!v)throw new Error('Nothing to save');
    if(s==='vehicles'){
      if(!v.id)throw new Error('Vehicle has no ID');if(!String(v.reg||'').trim())throw new Error('Vehicle registration number is required');
      if(!Array.isArray(v.axles)||!v.axles.length)throw new Error('Vehicle needs an axle layout');
      const old=await x.get('vehicles',v.id),regCh=!old||normReg(old.reg)!==normReg(v.reg),codeCh=v.code&&(!old||normReg(old.code||'')!==normReg(v.code));
      if(regCh||codeCh){for(const o of await x.all('vehicles')){if(o.id===v.id)continue;
        if(regCh&&normReg(o.reg)===normReg(v.reg))throw new Error(`Vehicle number ${v.reg} is already registered${o.active===false?' (it is in Archived vehicles: restore it or delete it first)':''}`);
        if(codeCh&&o.code&&normReg(o.code)===normReg(v.code))throw new Error(`Vehicle code ${v.code} is already used by ${o.reg}`)}}}
    else if(s==='tyres'){if(!v.id)throw new Error('Tyre has no code');if(v.status&&typeof STATUSES!=='undefined'&&!STATUSES.includes(v.status))throw new Error('Unknown tyre status: '+v.status);if(v.vehicleId&&!v.positionId)throw new Error('A fitted tyre needs a position')}
    else if(s==='tyreModels'){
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
