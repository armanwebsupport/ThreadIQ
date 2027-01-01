/* Phase 4: tyre rotation. A tyre keeps its permanent ID; positions change and every move is kept as a new fitment record. */
async function rotation(arg){
  const vs=(await DB.all('vehicles')).filter(v=>v.active!==false),ty=await DB.all('tyres'),rts=(await DB.all('rotations')).sort((a,b)=>String(b.created||b.date||'').localeCompare(String(a.created||a.date||'')));
  const hist=rts.length?rts.map(r=>`<div class="card"><b style="color:var(--purple)">${r.id}</b> · ${vLabelId(r.vehicleId,r.reg)}<div class="mut">${fmt(r.date)} · ${r.km} KM · ${r.hours} hrs · ${esc(r.technician)}</div>${r.moves.map(m=>`<div><span style="cursor:pointer;color:var(--cyan)" onclick="go('tyre/${m.tyreId}')">${m.tyreId}</span>: ${esc(m.fromLabel)} → ${esc(m.toLabel)}</div>`).join('')}${r.remarks?`<div class="mut">${esc(r.remarks)}</div>`:''}</div>`).join(''):'<div class="card mut">No rotations recorded yet.</div>';
  $('#view').innerHTML='<h2>Tyre Rotation</h2>'+(!vs.length?'<div class="card mut">Add a vehicle first.</div>':`<form id="rtf" class="card">
  <label>Vehicle Registration Number *</label><select id="rtv" required>${vOpts(vs,ty,arg)}</select>
  <label>Current Tyre Positions</label><div id="rtl" class="mut">Select a vehicle</div>
  <label>Tyre to Rotate *</label><select id="rtt" required></select><label>New Position *</label><select id="rtn" required></select><div class="mut" id="rti"></div>
  <label>Rotation Date</label><input id="rtd" type="date" value="${today()}">${rdRow(null)}<label>Remarks</label><textarea id="rtm" rows="2"></textarea><br><button class="btn">Rotate Tyre</button></form>`)+'<h3>Rotation History</h3><div id="rhl">'+hist+'</div>';
  if(!vs.length)return;enhance('#rtv',{title:'Select vehicle'});enhance('#rtt',{title:'Tyre to rotate',hint:'Type tyre number'});listFilter('#rhl','Search rotation history (vehicle, code, tyre)');
  const vOf=()=>vs.find(x=>x.id===$('#rtv').value),on=v=>ty.filter(t=>t.vehicleId===v.id),occ=(v,p)=>on(v).find(t=>t.positionId===p);
  const fillN=()=>{const v=vOf(),t=ty.find(x=>x.id===$('#rtt').value);$('#rtn').innerHTML='<option value="">Select new position</option>'+(v&&t?buildLayout(v.axles).filter(p=>p.id!==t.positionId).map(p=>{const o=occ(v,p.id);return`<option value="${p.id}">${p.label} ${o?'(swap with '+o.id+')':'(empty)'}</option>`}).join(''):'');$('#rti').textContent=''};
  const fill=()=>{const v=vOf();$('#rtl').innerHTML=v?buildLayout(v.axles).map(p=>{const o=occ(v,p.id);return`<div>${p.label}: <b style="color:var(--cyan)">${o?o.id:'Empty'}</b></div>`}).join(''):'Select a vehicle';
    $('#rtt').innerHTML=tOpts(v?buildLayout(v.axles).map(p=>occ(v,p.id)).filter(Boolean):[],vs);if(v){$('#rk').value=v.odo;$('#rh').value=v.hours}fillN()};
  $('#rtv').onchange=fill;$('#rtt').onchange=fillN;
  $('#rtn').onchange=()=>{const v=vOf(),o=occ(v,$('#rtn').value);$('#rti').textContent=o?`${o.id} will move to the old position of the selected tyre.`:''};fill();
  $('#rtf').onsubmit=async e=>{e.preventDefault();const v=vOf(),all=(await DB.all('tyres')).filter(t=>t.vehicleId===v.id),t=all.find(x=>x.id===$('#rtt').value),to=$('#rtn').value,o=all.find(x=>x.positionId===to);
    if(!t||!to)return toast('Select a tyre and a new position');if(to===t.positionId)return toast('Choose a different position');
    const fl=posLabel(v,t.positionId),tl=posLabel(v,to),pre=chkReading(v,$('#rk').value,$('#rh').value);if(pre)return toast(pre);
    if(!confirm(`Rotate ${t.id}\nVehicle: ${vTxt(v)}\nFrom: ${fl}\nTo: ${tl}`+(o?`\n\n${o.id} will move from ${tl} to ${fl}`:'')+'\n\nContinue?'))return;
    let id;try{id=await Logic.rotate({vehicleId:v.id,tyreId:t.id,toPos:to,date:$('#rtd').value||today(),km:$('#rk').value,hours:$('#rh').value,remarks:$('#rtm').value.trim()})}catch(x){return toast(x.message)}
    toast('Rotation completed: '+id);rotation(v.id)}}
