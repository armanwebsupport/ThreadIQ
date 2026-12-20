/* ThreadIQ v3 - Cloud account (Supabase Auth, email + password).
   The app still works offline: the login is asked once, the session is then kept on the phone.
   Phone OTP can be added later in signIn() without touching the rest. */
const Cloud=(()=>{
  let client=null;
  const cfg=()=>window.THREADIQ_SUPABASE_CONFIG||{};
  const get=()=>{if(client)return client;const c=cfg();if(!c.isConfigured||!window.supabase||!window.supabase.createClient)return null;
    client=window.supabase.createClient(c.url,c.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storage:window.localStorage}});return client};
  const info=()=>{try{return JSON.parse(localStorage.getItem('tiq_cloud')||'null')}catch(e){return null}};
  const setInfo=o=>{try{o?localStorage.setItem('tiq_cloud',JSON.stringify(o)):localStorage.removeItem('tiq_cloud')}catch(e){}};
  const nice=e=>{const m=(e&&e.message)||String(e);if(/invalid login/i.test(m))return 'Email ya password galat hai';if(/failed to fetch|network/i.test(m))return 'Internet nahi hai. Pehli baar login ke liye internet chahiye';if(/email not confirmed/i.test(m))return 'Email confirm nahi hua. Supabase me user ko confirm karo';return m};

  async function loadProfile(user){
    const {data,error}=await get().from('profiles').select('company_id,role,name,active').eq('id',user.id).maybeSingle();
    if(error)throw error;
    if(!data)throw new Error('Is account ko kisi company se link nahi kiya gaya. Admin se profile banwao');
    if(data.active===false)throw new Error('Ye account band hai');
    let last=null;try{last=localStorage.getItem('tiq_last_cid')}catch(e){}
    if(last&&last!==data.company_id)throw new Error('Ye phone pehle dusri company ke data ke saath use hua hai. App ka data clear karke dobara try karo');
    try{localStorage.setItem('tiq_last_cid',data.company_id)}catch(e){}
    const o={uid:user.id,email:user.email,cid:data.company_id,role:data.role,name:data.name||''};setInfo(o);return o}

  async function signIn(email,pw){
    const {data,error}=await get().auth.signInWithPassword({email:String(email||'').trim(),password:pw});
    if(error)throw error;
    try{return await loadProfile(data.user)}catch(e){try{await get().auth.signOut()}catch(_){}setInfo(null);throw e}}

  async function signOut(){try{await get().auth.signOut()}catch(e){}setInfo(null)}

  function loginUi(next,msg){
    const el=$('#lock');el.classList.remove('hidden');
    el.innerHTML=`<div class="lbox"><h2>ThreadIQ Login</h2><form id="cf" class="card"><div class="mut">Apne company account se login karo.</div>
      <label>Email</label><input id="ce" type="email" autocomplete="username" required>
      <label>Password</label><input id="cpw" type="password" autocomplete="current-password" required>
      <div id="cerr" style="color:var(--bad);min-height:20px;margin-top:6px">${esc(msg||'')}</div><br><button class="btn" id="cgo" type="submit">Login</button></form></div>`;
    $('#cf').onsubmit=async e=>{e.preventDefault();const b=$('#cgo'),er=$('#cerr');b.disabled=true;er.textContent='';
      try{await signIn($('#ce').value,$('#cpw').value);el.classList.add('hidden');el.innerHTML='';next();Sync.start()}
      catch(x){er.textContent=nice(x);b.disabled=false}}}

  /* runs before the PIN lock / registration. No SDK or no config = old offline behaviour, nothing blocked. */
  async function gate(next){
    const c=get();if(!c){console.warn('ThreadIQ: cloud login skipped (Supabase SDK or config missing)');return next()}
    let ses=null;try{ses=(await c.auth.getSession()).data.session}catch(e){}
    const i=info();
    if(ses&&i&&i.uid===ses.user.id){next();Sync.start();return}
    if(ses){try{await loadProfile(ses.user);next();Sync.start();return}catch(e){return loginUi(next,nice(e))}}
    loginUi(next)}

  /* Settings card: account, Sync now, Logout */
  function mountCard(after){
    const i=info();if(!after||!get())return;
    after.insertAdjacentHTML('afterend',`<div class="card" id="cloudcard"><h3 style="margin-top:0">Cloud Account</h3>${i?`<div class="mut">${esc(i.email)} · ${esc(i.role)}</div><br><button class="btn sec" id="csync">Sync now</button><button class="btn red" id="cout">Logout</button>`:'<div class="mut">Login nahi hai.</div>'}</div>`);
    const s=$('#csync');if(s)s.onclick=async()=>{s.disabled=true;await Sync.run();s.disabled=false;toast(Sync.lastError()?'Sync error: '+Sync.lastError():'Sync ho gaya');const st=$('#syncst');if(st)st.textContent=Sync.status(await Sync.pending())};
    const o=$('#cout');if(o)o.onclick=async()=>{const n=await Sync.pending();if(n&&!confirm(n+' changes abhi server pe upload nahi hue. Logout karne se pehle internet pe Sync now karo. Phir bhi logout karein?'))return;await signOut();location.reload()}}

  return{client:get,info,gate,signIn,signOut,mountCard,available:()=>!!get()};
})();
