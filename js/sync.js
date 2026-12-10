/* ThreadIQ v2 - Sync layer (prepared, not connected yet).
   Every saved / deleted record is listed in the local 'outbox' store (store + record id + time).
   When a Supabase project is connected later, this list is exactly what has to be uploaded. Nothing leaves the phone today. */
const Sync={
  enabled:false,provider:'Supabase (planned)',
  async pending(){try{return(await DB.all('outbox')).length}catch(e){return 0}},
  async markAll(){const at=new Date().toISOString();await DB.tx([...['vehicles','tyres','inspections','replacements','rotations','fitments','maintenance','tyreModels']],async x=>{for(const s of['vehicles','tyres','inspections','replacements','rotations','fitments','maintenance','tyreModels'])for(const r of await x.all(s)){await x.putRaw('outbox',{id:s+'|'+r.id,store:s,rid:r.id,op:'put',at})}})},
  status(n){return this.enabled?'Connected':`Offline mode · ${n} record${n===1?'':'s'} listed for the future online sync`}
};
