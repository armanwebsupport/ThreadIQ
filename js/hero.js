/* Home hero: swinging tyre header. Images: assets/images/header/01..12 */
function tqHero(box){
box.innerHTML=`<div class="s"><div class="l q"></div><div class="l w"></div><svg><line stroke="#000" stroke-width="3"/><g><rect x="-6" y="-40" width="12" height="12" rx="2" fill="#b8860b"/><circle r="30" fill="#f7f8fa" stroke="#2b2f36" stroke-width="6"/><path d="M-15.6 15.6A22 22 0 0 1-19-11" fill="none" stroke="#d93636" stroke-width="5"/><path d="M-19-11A22 22 0 0 1 19-11" fill="none" stroke="#158a50" stroke-width="5"/><path d="M19-11A22 22 0 0 1 15.6 15.6" fill="none" stroke="#e6a100" stroke-width="5"/><text y="20" text-anchor="middle" font-size="8" font-weight="700" fill="#2b2f36">PSI</text><line class="nd" y1="5" y2="-19" stroke="#111" stroke-width="3" stroke-linecap="round"/><circle r="4" fill="#111"/></g></svg></div>`;
const el=box.firstElementChild;
const LINES=[
['Unplanned breakdown?','Inspect early.'],
['Low tyre pressure?','Act immediately.'],
['Tread below limit?','Replace in time.'],
['Safety at risk?','Check every wheel.'],
['Missing tyre history?','Every serial recorded.'],
['Rising tyre cost?','Measure every kilometre.']
];
const [a,b]=el.querySelectorAll('.l'),rope=el.querySelector(':scope>svg'),ln=rope.querySelector('line'),g=rope.querySelector('g');
// one scene per line: breakdown, pressure, limit, safety, history, cost
const SCENES=[
'<path d="M0 185H400"/><path d="M20 100h95v65H20zM115 120h35l20 25v20h-55z"/><circle cx="48" cy="170" r="15"/><circle cx="145" cy="170" r="15"/><path d="M330 100l42 72h-84zM330 125v22M330 158v2"/>',
'<circle cx="335" cy="125" r="70"/><path d="M335 125l35-40M285 155l12-7M270 120h15M290 80l11 10M335 58v14M380 80l-11 10M400 120h-15"/><circle cx="55" cy="165" r="45"/><circle cx="55" cy="165" r="20"/>',
'<path d="M20 0v210M80 0v210M20 20l30 20 30-20M20 70l30 20 30-20M20 120l30 20 30-20M20 170l30 20 30-20M340 20h40v170h-40zM340 50h15M340 80h22M340 110h15M340 140h22M340 170h15"/>',
'<path d="M325 45l55 20v45q-5 50-55 75q-50-25-55-75V65zM298 112l20 20 35-42"/><path d="M10 175l40-70 40 70zM50 130v20M50 162v2"/>',
'<path d="M25 50h95v140H25zM52 40h40v20H52zM45 90h55M45 120h55M45 150h35M285 80v80M297 80v80M315 80v80M323 80v80M343 80v80M360 80v80M370 80v80"/><path d="M270 65h-12v20M385 65h12v20M270 175h-12v-20M385 175h12v-20"/>',
'<path d="M20 190V30M20 190h120M35 160l35-30 25 15 40-65M112 80h23v23"/><circle cx="335" cy="130" r="55"/><path d="M315 105h42M315 120h42M325 105q30 0 20 22q-7 10-27 8l32 30"/>'];
function put(n,k){
 const text=LINES[k][n===a?0:1];

 n.innerHTML=`<svg viewBox="0 0 400 210" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" opacity=".22">${SCENES[k]}</svg><span style="position:relative">${text}</span>`;
 const im=new Image(),ext=['jpg','png','jpeg','webp'],name=String(k*2+(n===a?1:2)).padStart(2,'0');let e=0;
 im.alt='';im.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.5)';
 const sp=n.querySelector('span');
 im.onload=()=>{sp.style.color='#fff';sp.style.textShadow='0 2px 8px #000'};
 im.onerror=()=>{if(++e<ext.length)im.src=`assets/images/header/${name}.${ext[e]}`;else im.remove()};
 im.src=`assets/images/header/${name}.jpg`;n.insertBefore(im,sp);
}
const H=210,PY=-60,L=200,MAX=.95;
let i=0,side=-1,th=-MAX,ph=-Math.PI/2,drag=false,prev=performance.now();
put(a,0);put(b,0);
function ang(e){const r=el.getBoundingClientRect();return Math.max(-MAX,Math.min(MAX,Math.atan2(e.clientX-r.left-r.width/2,Math.max(40,e.clientY-r.top-PY))))}
el.onpointerdown=e=>{drag=true;el.setPointerCapture(e.pointerId);th=ang(e)};
el.onpointermove=e=>{if(drag)th=ang(e)};
el.onpointerup=el.onpointercancel=()=>{if(!drag)return;drag=false;ph=Math.asin(th/MAX)};
function frame(t){
 const dt=Math.min(.033,(t-prev)/1000);prev=t;
 if(!el.clientWidth)return requestAnimationFrame(frame);
 if(!drag){ph+=dt*1.5;th=MAX*Math.sin(ph)}
 // change the hidden layer only when the other one covers the card
 if(side<0&&th>.9){side=1;i=(i+1)%LINES.length;put(a,i)}
 else if(side>0&&th<-.9){side=-1;put(b,i)}
 const W=el.clientWidth,x=W/2+Math.tan(th)*(H-PY),top=W/2+Math.tan(th)*-PY;
 b.style.clipPath=`polygon(0 0,${top}px 0,${x}px 100%,0 100%)`;
 const bx=W/2+Math.sin(th)*L,by=PY+Math.cos(th)*L;
 ln.setAttribute('x1',W/2);ln.setAttribute('y1',PY);ln.setAttribute('x2',bx);ln.setAttribute('y2',by);
 g.setAttribute('transform',`translate(${bx} ${by}) rotate(${th*20})`);
 g.querySelector('.nd').setAttribute('transform',`rotate(${th*130})`);
 if(el.isConnected)requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
