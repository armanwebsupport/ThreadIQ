/* ThreadIQ v2 - Business Logic layer: inspection, fitment, replacement, rotation, lifecycle, vehicle records.
   Each operation below is ONE transaction through the Data Access Layer: it is saved completely or not at all
   (an interrupted rotation can no longer leave half-moved tyres). Screens only collect the input and call these. */
const readingErr=(v,km,h)=>{if(km===''||km==null||isNaN(+km))return'Enter the current KM reading';h=(h===''||h==null)?v.hours:+h;return +km<v.odo?`KM cannot be lower than the vehicle's current reading (${v.odo})`:h<v.hours?`Hours cannot be lower than the vehicle's current reading (${v.hours})`:null};
async function setReading(x,v,km,h){const e=readingErr(v,km,h);if(e)throw new Error(e);v.hours=(h===''||h==null)?v.hours:+h;v.odo=+km;await x.put('vehicles',v)}
const closeOpenFits=async(x,tid,date,v,reason)=>{for(const f of(await x.all('fitments')).filter(f=>f.tyreId===tid&&!f.toDate)){f.toDate=date;f.toKm=v.odo;f.toHours=v.hours;f.reason=reason;await x.put('fitments',f)}};
async function fitIn(x,t,v,pid,date,via){
  if((await x.byVehicle(v.id)).some(o=>o.positionId===pid&&o.id!==t.id))throw new Error('This position is not empty');
  await x.put('fitments',{id:await x.nextId('FT',5),tyreId:t.id,vehicleId:v.id,positionId:pid,fromDate:date,fromKm:v.odo,fromHours:v.hours,toDate:null,toKm:null,reason:'',...(via?{via}:{})});
  t.stepneyOf=null;t.vehicleId=v.id;t.positionId=pid;t.status='In-Service';t.installDate=date;addEvent(t,'Fitted',`Fitted on ${vTxt(v)} – ${posLabel(v,pid)}`,date);await x.put('tyres',t)}

/* ---------- automatic tyre signal (green / yellow / red) ---------- */
const condLevel=c=>['Needs Attention'].includes(c)?1:['Critical','Unserviceable'].includes(c)?2:0;
function signalOf(e,size){const sd=stdFor(size),c=cfg(),R=[];let lvl=0;const up=(l,t)=>{R.push(t);if(l>lvl)lvl=l};
  const tr=hasV(e.treadCurrent)?+e.treadCurrent:null,p=hasV(e.pressure)?+e.pressure:null,ph=(e.physical||[]).filter(x=>x!=='No Visible Damage');
  if(tr!=null){if(sd&&hasV(sd.minTread)&&tr<=+sd.minTread)up(2,`Tread ${tr} mm is at or below the company minimum (${sd.minTread} mm)`);else if(hasV(c.replaceTread)&&tr<=+c.replaceTread)up(2,`Tread ${tr} mm is at or below your replacement limit (${c.replaceTread} mm)`);else if(hasV(c.lowTread)&&tr<=+c.lowTread)up(1,`Tread ${tr} mm is at or below your low-tread limit (${c.lowTread} mm)`)}
  if(p!=null){const pf=sd&&hasV(sd.psi)?pressureFlag(sd,p,size):null;if(pf)up(1,pf);else if(!(sd&&hasV(sd.psi))){if(hasV(c.minPsi)&&p<+c.minPsi)up(1,`${p} PSI is below your minimum (${c.minPsi} PSI)`);if(hasV(c.maxPsi)&&p>+c.maxPsi)up(1,`${p} PSI is above your maximum (${c.maxPsi} PSI)`)}}
  if(ph.some(x=>['Bulge','Exposed Cord'].includes(x)))up(2,'Serious damage: '+ph.filter(x=>['Bulge','Exposed Cord'].includes(x)).join(', '));else if(ph.length)up(1,'Damage: '+ph.join(', '));
  if(e.severity==='Severe')up(2,'Damage severity: Severe');else if(e.severity==='Moderate')up(1,'Damage severity: Moderate');
  if(e.valve&&e.valve!=='Good')up(1,'Valve: '+e.valve);if(e.rim&&e.rim!=='Good')up(1,'Rim: '+e.rim);if(e.nut==='Missing')up(2,'Wheel nut missing');else if(e.nut&&e.nut!=='Tight')up(1,'Wheel nut: '+e.nut);
  if(e.wearObs&&!isNormalWear(e.wearObs))up(1,'Tread wear: '+e.wearObs);
  if(e.manualCondition){const l=condLevel(e.manualCondition);if(l)up(l,'Inspector marked the tyre: '+e.manualCondition)}
  return{lvl,cond:['Good','Needs Attention','Critical'][lvl],cls:['g','y','r'][lvl],reasons:R}}
/* the saved condition is the worse of the automatic result and what the inspector chose */
const finalCond=(manual,sig)=>condLevel(manual)>=sig.lvl&&(manual||sig.lvl===0)?manual||'Good':sig.cond;

const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const Logic={
  /* the tyre code IS the serial number: rename a tyre everywhere (one transaction) */
  async renameTyre(oldId,newId){return DAL.tx(['fitments','inspections','replacements','rotations','maintenance'],async x=>{
    const t=await x.get('tyres',oldId);if(!t)throw new Error('Tyre not found');if(oldId!==newId&&await x.get('tyres',newId))throw new Error('This serial number is already used');
    const re=new RegExp('(?<![A-Za-z0-9._-])'+reEsc(oldId)+'(?![A-Za-z0-9._-])','g'),fix=s=>typeof s==='string'?s.replace(re,newId):s;
    for(const o of await x.all('tyres')){if(o.id===oldId)continue;let c=false;(o.history||[]).forEach(h=>{if(h.text&&re.test(h.text)){re.lastIndex=0;h.text=fix(h.text);c=true}re.lastIndex=0});if(c)await x.put('tyres',o)}
    for(const f of await x.all('fitments'))if(f.tyreId===oldId){f.tyreId=newId;await x.put('fitments',f)}
    for(const i of await x.all('inspections')){let c=false;(i.entries||[]).forEach(e=>{if(e.tyreId===oldId){e.tyreId=newId;c=true}});if(c)await x.put('inspections',i)}
    for(const r of await x.all('replacements')){let c=false;['oldTyreId','newTyreId'].forEach(k=>{if(r[k]===oldId){r[k]=newId;c=true}});if(c)await x.put('replacements',r)}
    for(const r of await x.all('rotations')){let c=false;(r.moves||[]).forEach(m=>{if(m.tyreId===oldId){m.tyreId=newId;c=true}});if(c)await x.put('rotations',r)}
    for(const j of await x.all('maintenance'))if(j.tyreId===oldId){j.tyreId=newId;await x.put('maintenance',j)}
    const nt={...t,id:newId,serial:newId,noSerial:false,history:(t.history||[]).map(h=>({...h,text:fix(h.text)}))};
    if(oldId!==newId)addEvent(nt,'ID Changed',`Tyre code changed from ${oldId} to ${newId} (serial number)`);
    await x.put('tyres',nt);if(oldId!==newId)await x.del('tyres',oldId);return newId})},
  async createTyre(t){return DAL.tx([],async x=>{if(await x.get('tyres',t.id))throw new Error('This serial number is already used');await x.put('tyres',t);return t})},
  /* fit a tyre (existing in store, or a new one when isNew) on a vehicle position */
  async fit({tyre,tyreId,isNew,vehicleId,positionId,date,km,hours}){return DAL.tx(['fitments'],async x=>{
    const t=tyre||await x.get('tyres',tyreId),v=await x.get('vehicles',vehicleId);if(!t||!v)throw new Error('Tyre or vehicle not found');
    if(isNew){if(await x.get('tyres',t.id))throw new Error('This serial number is already used')}else{if(t.vehicleId)throw new Error('This tyre is already fitted on a vehicle');if(t.status==='Scrapped')throw new Error('A scrapped tyre cannot be fitted')}
    await setReading(x,v,km,hours);await fitIn(x,t,v,positionId,date||today());return t})},
  async remove({tyreId,reason,scrap,date,km,hours}){return DAL.tx(['fitments'],async x=>{
    const t=await x.get('tyres',tyreId),v=t&&t.vehicleId?await x.get('vehicles',t.vehicleId):null;if(!t||!v)throw new Error('This tyre is not fitted on a vehicle');
    const bad=(await x.all('fitments')).find(f=>f.tyreId===tyreId&&!f.toDate&&f.fromDate&&date<f.fromDate);if(bad)throw new Error('Removal date cannot be before the fitting date ('+bad.fromDate+')');
    await setReading(x,v,km,hours);await closeOpenFits(x,tyreId,date,v,reason);
    addEvent(t,scrap?'Scrapped':'Removed',`${scrap?'Scrapped at removal from':'Removed from'} ${vTxt(v)} – ${posLabel(v,t.positionId)} at ${v.odo} KM / ${v.hours} hrs. Reason: ${reason}`,date);
    t.vehicleId=null;t.positionId=null;t.status=scrap?'Scrapped':'Removed';await x.put('tyres',t)})},
  async rotate({vehicleId,tyreId,toPos,date,km,hours,remarks}){return DAL.tx(['fitments','rotations'],async x=>{
    const v=await x.get('vehicles',vehicleId),on=await x.byVehicle(vehicleId),t=on.find(o=>o.id===tyreId),o=on.find(q=>q.positionId===toPos);
    if(!v||!t||!toPos)throw new Error('Select a tyre and a new position');if(toPos===t.positionId)throw new Error('Choose a different position');
    await setReading(x,v,km,hours);const moves=[{t,from:t.positionId,to:toPos},...(o?[{t:o,from:toPos,to:t.positionId}]:[])],log=[];
    for(const m of moves){await closeOpenFits(x,m.t.id,date,v,'Rotation');
      await x.put('fitments',{id:await x.nextId('FT',5),tyreId:m.t.id,vehicleId:v.id,positionId:m.to,fromDate:date,fromKm:v.odo,fromHours:v.hours,toDate:null,toKm:null,reason:'',via:'Rotation'});
      m.t.positionId=m.to;addEvent(m.t,'Rotation',`Rotated on ${vTxt(v)}: ${posLabel(v,m.from)} → ${posLabel(v,m.to)} at ${v.odo} KM / ${v.hours} hrs`,date);await x.put('tyres',m.t);
      log.push({tyreId:m.t.id,from:m.from,to:m.to,fromLabel:posLabel(v,m.from),toLabel:posLabel(v,m.to)})}
    const id=await x.nextId('RT',6);await x.put('rotations',{id,vehicleId:v.id,reg:v.reg,code:v.code||'',date,km:v.odo,hours:v.hours,moves:log,remarks:remarks||'',technician:prof().name,created:new Date().toISOString()});return id})},
  async replace({vehicleId,positionId,newTyreId,date,km,hours,reason,afterStatus,details,remarks}){return DAL.tx(['fitments','replacements'],async x=>{
    const v=await x.get('vehicles',vehicleId),old=(await x.byVehicle(vehicleId)).find(t=>t.positionId===positionId),nw=await x.get('tyres',newTyreId);
    if(!v||!old||!nw)throw new Error('Select the old and the new tyre');if(nw.vehicleId||!['New','Spare'].includes(nw.status))throw new Error('The new tyre must be in store (New or Spare)');
    const lbl=posLabel(v,positionId);await setReading(x,v,km,hours);await closeOpenFits(x,old.id,date,v,reason);
    old.vehicleId=null;old.positionId=null;old.status=afterStatus;addEvent(old,afterStatus==='Scrapped'?'Scrapped':'Removed',`Replaced by ${nw.id} on ${vTxt(v)} – ${lbl} at ${v.odo} KM / ${v.hours} hrs. Reason: ${reason}`,date);await x.put('tyres',old);
    await fitIn(x,nw,v,positionId,date);addEvent(nw,'Replacement',`Installed as replacement for ${old.id}${details?'. '+details:''}`,date);await x.put('tyres',nw);
    const id=await x.nextId('RP',6);await x.put('replacements',{id,vehicleId:v.id,reg:v.reg,code:v.code||'',positionId,positionLabel:lbl,oldTyreId:old.id,oldBrand:old.brand,oldSize:old.size,oldStatusAfter:afterStatus,newTyreId:nw.id,newBrand:nw.brand,newSize:nw.size,date,km:v.odo,hours:v.hours,reason,installDetails:details||'',technician:prof().name,remarks:remarks||'',created:new Date().toISOString()});return id})},
  async completeInspection(ins){return DAL.tx(['inspections'],async x=>{
    const v=await x.get('vehicles',ins.vehicleId);if(!v)throw new Error('Vehicle not found');await setReading(x,v,ins.km,ins.hours);
    for(const e of ins.entries){const t=await x.get('tyres',e.tyreId);if(!t)continue;t.condition=e.condition;t.currentTread=e.treadCurrent;t.lastInspection=ins.dateTime;addEvent(t,'Inspection',`${ins.id}: tread ${e.treadCurrent} mm, ${e.condition}`);await x.put('tyres',t)}
    ins.status='Completed';ins.completedAt=new Date().toISOString();ins.updated=ins.completedAt;if(!ins.id){ins.id=await x.nextId('INS',6);ins.created=ins.completedAt}await x.put('inspections',ins);return ins.id})},
  async setActive(id,active){return DAL.tx([],async x=>{const v=await x.get('vehicles',id);if(!v)throw new Error('Vehicle not found');v.active=active;await x.put('vehicles',v)})},
  /* delete a vehicle for good (e.g. registered by mistake) so the same number can be registered again.
     Tyres are never deleted: they go back to the store. The tyre's fitment history stays (with the old vehicle number).
     withRecords = also remove this vehicle's inspections, rotations, replacements and job cards. */
  async deleteVehicle(id,withRecords){const info=await Logic.vehicleCounts(id);await DAL.tx(['fitments','inspections','rotations','replacements','maintenance'],async x=>{
    const v=await x.get('vehicles',id);if(!v)throw new Error('Vehicle not found');const date=today(),ty=await x.byVehicle(id);
    for(const f of(await x.all('fitments')).filter(f=>f.vehicleId===id)){if(!f.toDate){f.toDate=date;f.toKm=v.odo;f.toHours=v.hours;f.reason='Vehicle deleted'}f.reg=v.reg;f.code=v.code||'';await x.put('fitments',f)}
    const touched=new Map();ty.forEach(t=>touched.set(t.id,t));
    if(withRecords){for(const s of['inspections','rotations','replacements','maintenance'])for(const r of await x.all(s))if(r.vehicleId===id){if(s==='inspections')(r.entries||[]).forEach(e=>touched.set(e.tyreId,null));await x.del(s,r.id)}}
    const left=withRecords?await x.all('inspections'):[];
    for(const [tid,known] of touched){const t=known||await x.get('tyres',tid);if(!t)continue;
      if(t.vehicleId===id){addEvent(t,'Removed',`Vehicle ${vTxt(v)} was deleted. Tyre moved to store`,date);t.vehicleId=null;t.positionId=null;if(t.status==='In-Service')t.status='Removed'}
      if(withRecords){let best=null;for(const i of left){if(i.status!=='Completed')continue;const e=(i.entries||[]).find(q=>q.tyreId===t.id);if(e&&(!best||i.dateTime>best.i.dateTime))best={i,e}}
        if(best){t.condition=best.e.condition;t.currentTread=best.e.treadCurrent;t.lastInspection=best.i.dateTime}else{t.condition='';t.currentTread=null;t.lastInspection=null}}
      await x.put('tyres',t)}
    await x.put('meta',{key:'delv_'+id,reg:v.reg,code:v.code||'',deleted:new Date().toISOString()});await x.del('vehicles',id)});
    if(typeof logAct==='function')logAct(`Vehicle ${info.reg} deleted${withRecords?' with its records':' (records kept)'}`,'data');return info},
  async vehicleCounts(id){const v=await DB.get('vehicles',id),c=async(s)=>(await DB.all(s)).filter(r=>r.vehicleId===id).length;return{reg:vTxt(v),tyres:(await DB.all('tyres')).filter(t=>t.vehicleId===id).length,inspections:await c('inspections'),rotations:await c('rotations'),replacements:await c('replacements'),jobs:await c('maintenance')}}
};
