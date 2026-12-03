/* local date/time as ISO text (toISOString alone gives UTC, which is the previous day in India before 05:30) */
const localISO=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString();
/* ThreadIQ database layer (IndexedDB). Stores are fixed for all phases. */
const DB=(()=>{
  const bell=()=>{if(typeof refreshBell==='function')refreshBell()},bump=()=>{try{localStorage.setItem('tiq_changes',String((+localStorage.getItem('tiq_changes')||0)+1))}catch(e){}};
  let db;const STORES=['vehicles','tyres','inspections','replacements','rotations','fitments','maintenance','users','audit','meta'];
  const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('threadiq',3);
    r.onupgradeneeded=e=>{const d=e.target.result;STORES.forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:s==='meta'?'key':'id'})})};
    r.onsuccess=e=>{db=e.target.result;ok()};r.onerror=()=>no(r.error)});
  const run=(s,m,f)=>new Promise((ok,no)=>{const t=db.transaction(s,m);const q=f(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)});
  const nextId=(prefix,pad)=>new Promise((ok,no)=>{const t=db.transaction('meta','readwrite'),o=t.objectStore('meta');let n;
    o.get('ctr_'+prefix).onsuccess=e=>{n=((e.target.result||{}).value||0)+1;o.put({key:'ctr_'+prefix,value:n})};
    t.oncomplete=()=>ok(prefix+'-'+String(n).padStart(pad,'0'));t.onerror=()=>no(t.error)});
  const exportAll=async()=>{const o={app:'ThreadIQ',version:1,exported:new Date().toISOString()};for(const s of STORES){let r=await run(s,'readonly',x=>x.getAll());if(s==='meta')r=r.filter(x=>x.key!=='snapshot');o[s]=r}return o};
  const check=d=>{if(!d||d.app!=='ThreadIQ')throw new Error('This is not a ThreadIQ backup file');if(!Array.isArray(d.maintenance))d.maintenance=[];if(!Array.isArray(d.audit)){d.audit=[];d.__keepAudit=true}if(!Array.isArray(d.users)){d.users=[];d.__keepUsers=true}for(const s of STORES)if(!Array.isArray(d[s]))throw new Error('Backup file is incomplete ('+s+' missing)');return d};
  const write=async d=>{const keep=await run('meta','readonly',o=>o.get('snapshot')),kAuth=d.__keepUsers?await run('meta','readonly',o=>o.get('auth')):null,kUsers=d.__keepUsers?await run('users','readonly',x=>x.getAll()):null,kAudit=d.__keepAudit?await run('audit','readonly',x=>x.getAll()):null;
    for(const s of STORES){await run(s,'readwrite',x=>x.clear());for(const r of d[s])await run(s,'readwrite',x=>x.put(r))}
    if(keep)await run('meta','readwrite',o=>o.put(keep));if(kAuth)await run('meta','readwrite',o=>o.put(kAuth));for(const u of kUsers||[])await run('users','readwrite',x=>x.put(u));for(const a of kAudit||[])await run('audit','readwrite',x=>x.put(a))};
  const importAll=async d=>{check(d);const snap=await exportAll();try{await write(d)}catch(e){await write(snap);throw new Error('Restore failed. Your previous data was kept')}};
  /* safety copy: one copy of all data kept inside the app before a restore / import, so it can be undone */
  const snapshot=async label=>{const data=await exportAll();delete data.users;delete data.audit;data.meta=data.meta.filter(x=>x.key!=='auth');await run('meta','readwrite',o=>o.put({key:'snapshot',at:new Date().toISOString(),label,counts:{vehicles:data.vehicles.length,tyres:data.tyres.length,inspections:data.inspections.length},data}))};
  const getSnapshot=()=>run('meta','readonly',o=>o.get('snapshot'));
  const undoSnapshot=async()=>{const s=await getSnapshot();if(!s)throw new Error('No safety copy found');await snapshot('Before undo ('+s.label+')');await importAll(s.data)};
  /* activity log rows are written here directly (they do not trigger the audit hook) */
  const log=async r=>{await run('audit','readwrite',o=>o.put(r));if(Math.random()<.02){const k=(await run('audit','readonly',o=>o.getAllKeys())).sort();if(k.length>3500)for(const x of k.slice(0,500))await run('audit','readwrite',o=>o.delete(x))}};
  return{open,nextId,exportAll,importAll,check,snapshot,getSnapshot,undoSnapshot,log,
    put:(s,v)=>run(s,'readwrite',o=>o.put(v)).then(r=>{bell();bump();if(typeof auditHook==='function'&&s!=='audit'&&s!=='users')auditHook(s,v);return r}),get:(s,k)=>run(s,'readonly',o=>o.get(k)),all:s=>run(s,'readonly',o=>o.getAll()),del:(s,k)=>run(s,'readwrite',o=>o.delete(k)).then(r=>{bell();bump();return r})};
})();
