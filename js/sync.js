/* ThreadIQ v3 - Cloud sync (Supabase). Offline-first: the phone database stays the main copy.
   Every save/delete is queued in the local 'outbox'. When online + logged in: PUSH the queue to the server, then PULL what other phones changed.
   Server table: public.records (company_id, store, id, data jsonb, deleted, updated_at) - see supabase/schema.sql.
   Rule if the same record changed on both sides before a sync: the phone's own unsent change wins (it is uploaded next). */
const SYNC_STORES=['vehicles','tyres','inspections','replacements','rotations','fitments','maintenance','tyreModels'];
const Sync=(()=>{
  let running=false,timer=null,started=false,last={at:null,err:null};
  const CH=200,PAGE=1000,OVERLAP=5*60*1000;
  const enabled=()=>!!(Cloud.client()&&Cloud.info());

  async function push(c,cid){
    const ob=(await DB.all('outbox')).filter(o=>SYNC_STORES.includes(o.store));if(!ob.length)return 0;
    const rows=[];
    for(const o of ob){const id=String(o.rid),rec=o.op==='del'?null:await DB.get(o.store,o.rid);
      rows.push(rec?{company_id:cid,store:o.store,id,data:rec,deleted:false}:{company_id:cid,store:o.store,id,data:{},deleted:true})}
    for(let i=0;i<rows.length;i+=CH){const {error}=await c.from('records').upsert(rows.slice(i,i+CH),{onConflict:'company_id,store,id'});if(error)throw error}
    /* clear only the entries that did not change while we were uploading */
    await DB.tx(['outbox'],async x=>{for(const o of ob){const cur=await x.get('outbox',o.id);if(cur&&cur.at===o.at)await x.delRaw('outbox',o.id)}});
    return rows.length}

  async function pull(c,cid){
    const m=await DB.get('meta','sync_cursor');let cursor=m&&m.value||null,from=cursor?new Date(new Date(cursor).getTime()-OVERLAP).toISOString():'1970-01-01T00:00:00Z',applied=0;
    const pend=new Set((await DB.all('outbox')).map(o=>o.store+'|'+o.rid));
    for(;;){
      const {data,error}=await c.from('records').select('store,id,data,deleted,updated_at').eq('company_id',cid).gte('updated_at',from).order('updated_at',{ascending:true}).order('store',{ascending:true}).order('id',{ascending:true}).limit(PAGE);
      if(error)throw error;if(!data||!data.length)break;
      const top=data[data.length-1].updated_at;
      await DB.tx(SYNC_STORES,async x=>{
        for(const r of data){
          if(!SYNC_STORES.includes(r.store)||pend.has(r.store+'|'+r.id))continue;
          if(r.deleted)await x.delRaw(r.store,r.id);else{await x.putRaw(r.store,r.data);
            const k=/^([A-Z]+)-(\d+)$/.exec(String(r.id));   /* keep this phone's id counters ahead of ids made on other phones */
            if(k){const key='ctr_'+k[1],cur=await x.get('meta',key);if(!cur||cur.value<+k[2])await x.putRaw('meta',{key,value:+k[2]})}}
          applied++}
        if(!cursor||top>cursor)await x.putRaw('meta',{key:'sync_cursor',value:top})});
      if(!cursor||top>cursor)cursor=top;
      if(data.length<PAGE)break;from=top}
    if(applied){if(typeof loadVC==='function')await loadVC();if(typeof refreshBell==='function')refreshBell()}
    return applied}

  const api={
    get enabled(){return enabled()},
    async pending(){try{return(await DB.all('outbox')).length}catch(e){return 0}},
    async markAll(){const at=new Date().toISOString();await DB.tx(SYNC_STORES,async x=>{for(const s of SYNC_STORES)for(const r of await x.all(s)){await x.putRaw('outbox',{id:s+'|'+r.id,store:s,rid:r.id,op:'put',at})}})},
    lastError(){return last.err},
    async run(){
      if(running||!enabled()||!navigator.onLine)return;running=true;
      try{const c=Cloud.client(),i=Cloud.info(),r=await Promise.race([c.auth.getSession(),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),8000))]),ses=r.data.session;
        if(!ses){if(r.error&&(r.error.name==='AuthRetryableFetchError'||/fetch|network/i.test(r.error.message||'')))return;throw new Error('Login expire ho gaya. Logout karke dobara login karo')}
        const up=await push(c,i.cid),down=await pull(c,i.cid);last={at:new Date(),err:null,up,down}}
      catch(e){last={at:last.at,err:(e&&e.message==='timeout')?'Server se connect nahi ho paya':((e&&e.message)||String(e))};console.error('sync',e)}
      finally{running=false;const el=document.getElementById('syncst');if(el)api.pending().then(n=>el.textContent=api.status(n))}},
    kick(){if(!enabled()||running)return;clearTimeout(timer);timer=setTimeout(()=>api.run(),3000)},
    start(){if(started){api.run();return}started=true;api.run();
      addEventListener('online',()=>api.run());document.addEventListener('visibilitychange',()=>{if(!document.hidden)api.run()});setInterval(()=>api.run(),120000)},
    status(n){if(!enabled())return`Offline mode · ${n} record${n===1?'':'s'} waiting (login nahi hai)`;
      const t=last.at?' · last sync '+last.at.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'';
      return`Connected · ${n?n+' waiting to upload':'all uploaded'}${t}${last.err?' · error: '+last.err:''}`}
  };
  return api;
})();
