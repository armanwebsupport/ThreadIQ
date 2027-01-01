/* local date/time as ISO text (toISOString alone gives UTC, which is the previous day in India before 05:30) */
const localISO=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString();
/* ThreadIQ v2 - Local Database layer (IndexedDB, works offline).
   Everything above this file talks to the database only through DB.tx / DB.put / DB.get (and the DAL in dal.js, which validates).
   v2: new store 'tyreModels' (Tyre Library) and 'outbox' (list of changed records, ready for a future Supabase sync). */
const DB=(()=>{
  const bell=()=>{if(typeof refreshBell==='function')refreshBell()},bump=()=>{try{localStorage.setItem('tiq_changes',String((+localStorage.getItem('tiq_changes')||0)+1))}catch(e){}try{if(typeof Sync!=='undefined'&&Sync.kick)Sync.kick()}catch(e){}};
  let db;const STORES=['vehicles','tyres','inspections','replacements','rotations','fitments','maintenance','users','audit','meta','tyreModels'],INTERNAL=['outbox'],NOSYNC=new Set(['audit','users','meta','outbox']);
  const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('threadiq',4);
    r.onupgradeneeded=e=>{const d=e.target.result,t=e.target.transaction;[...STORES,...INTERNAL].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:s==='meta'?'key':'id'})});
      const ts=t.objectStore('tyres');if(!ts.indexNames.contains('vehicleId'))ts.createIndex('vehicleId','vehicleId')};
    r.onsuccess=e=>{db=e.target.result;ok()};r.onerror=()=>no(r.error)});
  const run=(s,m,f)=>new Promise((ok,no)=>{const t=db.transaction(s,m);const q=f(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)});
  const rq=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  /* Transaction: everything done inside fn() is saved together or not at all.
     Inside fn use only x.get / x.all / x.put / x.del / x.nextId (never wait for anything else, or the browser closes the transaction). */
  const tx=(names,fn)=>new Promise((ok,no)=>{
    const all=[...new Set([...names,'meta','outbox','vehicles','tyres'])],t=db.transaction(all,'readwrite'),touched=[],ST=n=>t.objectStore(n);let result,failed=false;
    const x={
      get:(s,k)=>rq(ST(s).get(k)),all:s=>rq(ST(s).getAll()),putRaw:(s,v)=>rq(ST(s).put(v)),delRaw:(s,k)=>rq(ST(s).delete(k)),byVehicle:vid=>rq(ST('tyres').index('vehicleId').getAll(vid)),
      put:async(s,v)=>{if(typeof DAL!=='undefined')await DAL.check(x,s,v);touched.push([s,v,'put']);return rq(ST(s).put(v))},
      del:async(s,k)=>{touched.push([s,{id:k,key:k},'del']);return rq(ST(s).delete(k))},
      nextId:async(prefix,pad)=>{const o=ST('meta'),r=await rq(o.get('ctr_'+prefix)),n=((r||{}).value||0)+1;await rq(o.put({key:'ctr_'+prefix,value:n}));let g=localStorage.getItem('tiq_dev');if(!g){g=Array.from(crypto.getRandomValues(new Uint8Array(4)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');localStorage.setItem('tiq_dev',g)}return prefix+'-'+g+'-'+String(n).padStart(pad,'0')}};
    t.oncomplete=()=>{if(failed)return;bell();bump();let vch=false;for(const [s,v,op] of touched){if(s==='vehicles')vch=true;if(op==='put'&&s!=='audit'&&s!=='users'&&typeof auditHook==='function')auditHook(s,v)}
      if(vch&&typeof loadVC==='function')loadVC();ok(result)};
    t.onerror=()=>{failed=true;no(t.error)};t.onabort=()=>{failed=true;no(t.error||new Error('Save cancelled'))};
    (async()=>{try{result=await fn(x);if(typeof DAL!=='undefined')await DAL.verify(x,touched);
      const seen=new Set(),at=new Date().toISOString(),ob=ST('outbox');
      for(const [s,v,op] of touched){if(NOSYNC.has(s)||!v)continue;const rid=v.id,k=s+'|'+rid;if(seen.has(k)&&op==='put')continue;seen.add(k);await rq(ob.put({id:k,store:s,rid,op,at}))}
    }catch(e){failed=true;try{t.abort()}catch(_){}no(e)}})()});
  const nextId=(prefix,pad)=>tx([],x=>x.nextId(prefix,pad));
  const exportAll=async()=>{const o={app:'ThreadIQ',version:2,exported:new Date().toISOString()};for(const s of STORES){let r=await run(s,'readonly',x=>x.getAll());if(s==='meta')r=r.filter(x=>x.key!=='snapshot'&&x.key!=='session');o[s]=r}return o};
  const check=d=>{if(!d||d.app!=='ThreadIQ')throw new Error('This is not a ThreadIQ backup file');if(!Array.isArray(d.maintenance))d.maintenance=[];if(!Array.isArray(d.tyreModels))d.tyreModels=[];if(!Array.isArray(d.audit)){d.audit=[];d.__keepAudit=true}if(!Array.isArray(d.users)){d.users=[];d.__keepUsers=true}for(const s of STORES)if(!Array.isArray(d[s]))throw new Error('Backup file is incomplete ('+s+' missing)');return d};
  const write=async d=>{const keep=await run('meta','readonly',o=>o.get('snapshot')),kAuth=d.__keepUsers?await run('meta','readonly',o=>o.get('auth')):null,kUsers=d.__keepUsers?await run('users','readonly',x=>x.getAll()):null,kAudit=d.__keepAudit?await run('audit','readonly',x=>x.getAll()):null;
    /* one transaction: app band ho jaye to poora restore rollback hota hai */
    const old={};for(const s of SYNC_STORES)old[s]=await run(s,'readonly',x=>x.getAll());
    await new Promise((ok,no)=>{const t=db.transaction([...new Set([...STORES,'outbox'])],'readwrite'),at=new Date().toISOString(),ob=t.objectStore('outbox');t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error||new Error('Restore failed'));
      try{ob.clear();for(const s of STORES){if((s==='users'&&d.__keepUsers)||(s==='audit'&&d.__keepAudit))continue;const o=t.objectStore(s);o.clear();for(const r of d[s])o.put(r)}
      const m=t.objectStore('meta');if(keep)m.put(keep);if(kAuth)m.put(kAuth);
      for(const s of SYNC_STORES){const ids=new Set(d[s].map(r=>r.id)),q=(rid,op)=>ob.put({id:s+'|'+rid,store:s,rid,op,at});for(const r of old[s])if(!ids.has(r.id))q(r.id,'del');for(const id of ids)q(id,'put')}}catch(e){t.abort();no(e)}});
    if(typeof loadVC==='function')await loadVC();if(typeof normalizeData==='function')await normalizeData(true);if(typeof unifyTyreIds==='function')await unifyTyreIds()};
  const importAll=async d=>{check(d);if(typeof Sync!=='undefined')await Sync.run();const snap=await exportAll();try{await write(d)}catch(e){await write(snap);throw new Error('Restore failed. Your previous data was kept')}};
  /* safety copy: one copy of all data kept inside the app before a restore / import, so it can be undone */
  const snapshot=async label=>{const data=await exportAll();delete data.users;delete data.audit;data.meta=data.meta.filter(x=>x.key!=='auth');await run('meta','readwrite',o=>o.put({key:'snapshot',at:new Date().toISOString(),label,counts:{vehicles:data.vehicles.length,tyres:data.tyres.length,inspections:data.inspections.length},data}))};
  const getSnapshot=()=>run('meta','readonly',o=>o.get('snapshot'));
  const undoSnapshot=async()=>{const s=await getSnapshot();if(!s)throw new Error('No safety copy found');await snapshot('Before undo ('+s.label+')');await importAll(s.data)};
  /* activity log rows are written here directly (they do not trigger the audit hook) */
  const log=async r=>{await run('audit','readwrite',o=>o.put(r));if(Math.random()<.02){const k=(await run('audit','readonly',o=>o.getAllKeys())).sort();if(k.length>3500)for(const x of k.slice(0,500))await run('audit','readwrite',o=>o.delete(x))}};
  return{open,nextId,tx,exportAll,importAll,check,snapshot,getSnapshot,undoSnapshot,log,
    put:(s,v)=>tx([s],x=>x.put(s,v)),get:(s,k)=>run(s,'readonly',o=>o.get(k)),all:s=>run(s,'readonly',o=>o.getAll()),del:(s,k)=>tx([s],x=>x.del(s,k))};
})();
