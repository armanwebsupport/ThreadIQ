/* Vehicle config + axle/wheel layout. Axle code: S = single wheel per side, D = dual (outer+inner) per side. */
const CATS={
 car:{label:'Car – 4 Wheels',wheels:[4]},lcv:{label:'Light Commercial Vehicle – 4 or 6 Wheels',wheels:[4,6]},
 t6:{label:'Truck – 6 Wheels',wheels:[6]},t10:{label:'Truck – 10 Wheels',wheels:[10]},
 h12:{label:'Heavy Truck – 12 Wheels',wheels:[12]},h14:{label:'Heavy Truck – 14 Wheels',wheels:[14]},h18:{label:'Heavy Truck – 18 Wheels',wheels:[18]},
 custom:{label:'Custom Configuration',wheels:[4,6,10,12,14,18]}};
const PRESETS={4:['S','S'],6:['S','D'],10:['S','D','D'],12:['S','S','D','D'],14:['S','D','D','D'],18:['S','D','D','D','D']};
const MAKES=['Tata','BharatBenz','Ashok Leyland','Volvo','Scania','Mahindra','Eicher','Caterpillar','Komatsu','BEML','Other'];
const wheelsOf=ax=>ax.reduce((n,a)=>n+(a==='D'?4:2),0);
const axName=n=>n===1?'Front':['','','2nd','3rd','4th','5th','6th','7th','8th'][n]+' Axle';
/* Position id (A2-LO) is a slot id only – never a tyre identity. */
function buildLayout(ax){const out=[];ax.forEach((a,i)=>{const n=i+1,nm=axName(n);
  ['L','R'].forEach(s=>{const side=s==='L'?'Left':'Right';
   if(a==='S')out.push({id:`A${n}-${s}`,axle:n,side:s,type:'S',label:`${nm} ${side}`});
   else['O','I'].forEach(p=>out.push({id:`A${n}-${s}${p}`,axle:n,side:s,type:'D',pos:p,label:`${nm} ${side} ${p==='O'?'Outer':'Inner'}`}))})});return out}
/* Blueprint truck map (top view). Each wheel: top = tread (mm), bottom = pressure (PSI). */
function diagram(v,colors={},info=null){const ax=v.axles,n=ax.length,ay=i=>i?412+(i-1)*156:92,H=Math.max(ay(n-1),270)+190,f1=x=>x==null?'—':String(Math.round(x*10)/10),
 ln=(d,w=2,o=1)=>`<path d="${d}" fill="none" stroke="#e8f4ff" stroke-width="${w}" opacity="${o}"/>`,box=(x,y,w,h,r)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#fff" fill-opacity=".08" stroke="#e8f4ff" stroke-width="2"/>`;
 let s=`<svg viewBox="0 0 360 ${H}" width="100%" style="max-width:230px;display:block;margin:0 auto"><defs><pattern id="bpg" width="30" height="30" patternUnits="userSpaceOnUse">${ln('M30 0H0V30',1,.18)}</pattern></defs><rect x="1" y="1" width="358" height="${H-2}" rx="22" fill="#0f4c8f"/><rect x="1" y="1" width="358" height="${H-2}" rx="22" fill="url(#bpg)" stroke="#cfe6ff" stroke-width="2"/><text x="180" y="23" fill="#cfe6ff" font-size="13" text-anchor="middle">Front ▲</text>`;
 s+=ln(`M156 248V${H-30}H168V248M192 248V${H-30}H204V248`)+[272,318,H-80,H-42].map(y=>ln(`M156 ${y}H204`)).join('')+ln('M183 248V'+(H-90),1,.6);
 s+=`<path d="M112 68Q112 38 146 38H214Q248 38 248 68V238Q248 248 238 248H122Q112 248 112 238Z" fill="#fff" fill-opacity=".1" stroke="#e8f4ff" stroke-width="2"/>`+ln('M124 72Q180 54 236 72L226 100H134Z')+ln('M112 110H248M180 110V248',1,.7)+box(128,150,40,52,9)+box(192,150,40,52,9)+`<circle cx="142" cy="127" r="12" fill="none" stroke="#e8f4ff" opacity=".7"/>`;
 s+=box(114,286,34,74,9)+box(212,292,32,46,5)+ln('M108 324H156')+`<rect x="62" y="272" width="46" height="94" rx="9" fill="#d7dee9" stroke="#fff" stroke-width="2"/><text x="85" y="324" font-size="16" text-anchor="middle" fill="#012">–</text><text x="85" y="382" font-size="12" font-weight="700" text-anchor="middle" fill="#fff">Stepney</text>`;
 ax.forEach((a,i)=>{const y=ay(i),S=a==='S';s+=ln(`M${S?100:80} ${y+58}H${S?260:280}M${S?100:80} ${y+66}H${S?260:280}`,1,.6);if(i&&a==='D')s+=`<circle cx="180" cy="${y+62}" r="28" fill="#2a63a3" stroke="#e8f4ff" stroke-width="2"/>`});
 buildLayout(ax).forEach(t=>{const y=ay(t.axle-1),emp=colors[t.id]==='e',c={g:'#22d693',y:'#FFC928',r:'#ff6b78',w:'#FFFFFF'}[colors[t.id]]||(emp?'#ffffff14':'#d7dee9'),L=t.side==='L',
  x=t.type==='S'?(L?46:254):t.pos==='O'?(L?18:278):(L?84:212),m=x+32,d=info?info[t.id]||null:null,ink=emp?'#fff':'#061522',
  T=(yy,val,col,sz=18)=>`<text x="${m}" y="${y+yy}" font-size="${sz}" text-anchor="middle" fill="${col}" font-weight="800">${val}</text>`;
  const txt=!info?T(70,t.axle,ink):!d?T(70,'+',ink,24):T(42,f1(d.tread),d.tbad?'#8d0012':ink)+`<path d="M${x+13} ${y+62}H${x+51}" stroke="#061522" stroke-opacity=".3"/>`+T(98,d.psi==null?'—':Math.round(d.psi),d.pbad?'#8d0012':ink);
  s+=`<g onclick="posTap('${v.id||''}','${t.id}')" style="cursor:pointer"><rect x="${x}" y="${y}" width="64" height="124" rx="12" fill="${c}" stroke="#fff" stroke-width="2" ${emp?'stroke-dasharray="5 4"':''}/>${txt}</g>`});
 return s+'</svg>'}
const normReg=r=>r.toUpperCase().replace(/[^A-Z0-9]/g,'');
