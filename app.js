(()=>{'use strict';
if(/^#(xona=|onlayn)/.test(location.hash)){location.replace('klassik.html'+location.hash);return}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cfg=window.SHX_CONFIG||{};
const hasSrv=!!(cfg.url&&cfg.anonKey&&window.supabase);
const sb=hasSrv?supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true}}):null;
const SF_URL=window.SHX_SF_URL||new URL('vendor/stockfish.js',location.href).href;
const PZ=window.SHX_PUZZLES||[];
const LES=window.SHX_LESSONS||[];
const TCS=[{n:'Vaqtsiz',ic:'inf'},{n:'3 + 2',m:3,i:2,ic:'bolt'},{n:'5 + 3',m:5,i:3,ic:'flame'},{n:'10 + 0',m:10,i:0,ic:'clock'},{n:'15 + 10',m:15,i:10,ic:'clock'}];
const TCK=['Vaqtsiz','Blits','Blits','Tezkor','Tezkor'];
const LV=[{n:'Oson',skill:1,t:250},{n:"O'rta",skill:8,t:500},{n:'Kuchli',skill:15,t:1000},{n:'Maksimal',skill:20,t:2200}];
const GL={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'},VS='︎';
const PVAL={p:1,n:3,b:3,r:5,q:9,k:0};
const NAME={p:'piyoda',n:'ot',b:'fil',r:'ruh',q:'farzin',k:'shoh'};
const ACC2={p:'piyodani',n:'otni',b:'filni',r:'ruhni',q:'farzinni'};
const REASON={checkmate:'Mat',resign:'Taslim bo\'lish',timeout:'Vaqt tugadi',stalemate:'Pat',repetition:'Uch marta takrorlanish',insufficient:'Donalar yetarli emas',fifty:'50 yurish qoidasi',agreement:'Kelishuv',abort:'Bekor qilindi',banned:'Foydalanuvchi bloklandi'};
const AV={a1:'g:♞',a2:'g:♚',a3:'🦁',a4:'🦅',a5:'🐺',a6:'🐉',a7:'👑',a8:'🤖',a9:'⭐',a10:'🔥',a11:'💎',a12:'🦚'};
const BOARDS={classic:['#eeeed2','#769656'],wood:['#f0d9b5','#b58863'],ocean:['#dee3e6','#4b7399'],marble:['#ecebe6','#a3a29c'],night:['#7d8aa3','#38445c'],royal:['#f7e7b4','#b8862b']};
const COUNTRIES=[['UZ',"O'zbekiston"],['RU','Rossiya'],['KZ',"Qozog'iston"],['KG',"Qirg'iziston"],['TJ','Tojikiston'],['TM','Turkmaniston'],['AF','Afgʻoniston'],['AZ','Ozarbayjon'],['TR','Turkiya'],['AE','BAA'],['SA','Saudiya Arabistoni'],['KR','Koreya'],['CN','Xitoy'],['IN','Hindiston'],['DE','Germaniya'],['GB','Britaniya'],['FR','Fransiya'],['IT','Italiya'],['ES','Ispaniya'],['PL','Polsha'],['UA','Ukraina'],['US','AQSH'],['CA','Kanada'],['BR','Braziliya'],['JP','Yaponiya']];
const TIERS=[[0,'Yangi boshlovchi'],[1000,'Havaskor'],[1200,"O'rta daraja"],[1400,'Tajribali'],[1600,'Ekspert'],[1800,'Nomzod usta'],[2000,'Usta (Master)'],[2200,'Xalqaro usta'],[2400,'Grossmeyster']];
let ME=null,MYITEMS=new Set(),HB={unread:0,requests:0},skew=0,LOBBY={tc:2,rated:true},BOT={lvl:1,col:'w'},installEv=null,pending=null,ONLINE=null,ANN='';
const LS={get:(k,d)=>{try{const v=localStorage.getItem('shx-'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem('shx-'+k,JSON.stringify(v))}catch(e){}}};
const SET=Object.assign({lang:'uz',light:false,sound:true,notif:false},LS.get('set',{}));

/* ---------- tarjima ---------- */
const D=window.SHX_I18N||{uz:{}};
const t=k=>(D[SET.lang]&&D[SET.lang][k])||(D.uz&&D.uz[k])||k;
function applyI18n(){document.documentElement.lang=SET.lang;$$('[data-i]').forEach(e=>{e.textContent=t(e.dataset.i)});$$('[data-ip]').forEach(e=>{e.placeholder=t(e.dataset.ip)})}
function applyTheme(){setTimeout(()=>{try{applyWinter()}catch(e){}});document.documentElement.toggleAttribute('data-light',!!SET.light);document.querySelector('meta[name=theme-color]').content=SET.light?'#f3efe6':'#0b0d12'}
function saveSet(){LS.set('set',SET)}

/* ---------- yordamchilar ---------- */
let toastT=null;
function toast(m){const e=$('#toast');e.textContent=m;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,4000)}
async function rpc(name,args){const {data,error}=await sb.rpc(name,args||{});if(error)throw new Error(error.message);return data}
const errMsg=e=>(e&&e.message)||'Xatolik. Qayta urinib ko\'ring.';
const PCOLS='id,username,rating,avatar,country,vip,is_admin,last_seen,banned';
async function names(ids){ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return{};const {data}=await sb.from('profiles').select(PCOLS).in('id',ids);const m={};(data||[]).forEach(p=>m[p.id]=p);return m}
const ago=x=>{const s=Math.max(0,(Date.now()-Date.parse(x))/1000);return s<60?'hozir':s<3600?Math.floor(s/60)+' daq. oldin':s<86400?Math.floor(s/3600)+' soat oldin':Math.floor(s/86400)+' kun oldin'};
const isOn=p=>p&&p.last_seen&&Date.now()-Date.parse(p.last_seen)<5*60000;
const flag=cc=>cc&&/^[A-Z]{2}$/.test(cc)?String.fromCodePoint(...[...cc].map(c=>127397+c.charCodeAt(0))):'';
const cname=cc=>(COUNTRIES.find(c=>c[0]===cc)||[cc,cc])[1];
const AVC={a1:['#3a2c10','#0f0c06','#e2b04a'],a2:['#2a2316','#0c0a05','#f2c94c'],a3:['#4a2207','#140802','#f59e0b'],a4:['#0f2557','#050b1f','#93c5fd'],a5:['#1e293b','#070b14','#94a3b8'],a6:['#06331f','#02120a','#22c55e'],a7:['#3b0d6b','#12052b','#fbbf24'],a8:['#06303d','#021118','#22d3ee'],a9:['#231d5c','#090720','#facc15'],a10:['#4a0b0b','#150303','#f97316'],a11:['#0b4166','#03162a','#7dd3fc'],a12:['#4c0a2e','#16030d','#fb7185']};
function avHtml(p,cls){let id=(p&&p.avatar)||'a1';if(!AVC[id])id='a1';const c=AVC[id];return`<span class="av av2 ${cls||''}${p&&p.vip?' vip':''}" style="--b1:${c[0]};--b2:${c[1]};--ac:${c[2]}"><span class="avr"></span><svg class="avi" viewBox="0 0 512 512"><use href="#av-${id}" fill="url(#avg-${id})"/></svg><span class="avs"></span>${p&&isOn(p)&&cls!=='xl'?'<i class="on"></i>':''}</span>`}
const vb=p=>p&&(p.vip||p.is_admin)?'<svg class="vb"><use href="#i-check"/></svg>':'';
const nmHtml=(p,link)=>p?(link===false?`<span class="nm">${esc(p.username)}${vb(p)}</span>`:`<a class="nm" href="#/u/${encodeURIComponent(p.username)}">${esc(p.username)}${vb(p)}</a>`):'<span class="nm">?</span>';
function tier(r){let i=0;for(let k=0;k<TIERS.length;k++)if(r>=TIERS[k][0])i=k;const lo=TIERS[i][0],hi=TIERS[i+1]?TIERS[i+1][0]:lo+200;return{name:TIERS[i][1],pct:Math.min(100,Math.max(3,Math.round((r-lo)/(hi-lo)*100))),next:TIERS[i+1]?TIERS[i+1][1]:null,need:TIERS[i+1]?hi-r:0}}
const svg=id=>`<svg><use href="#i-${id}"/></svg>`;
function modal(html,onReady){const m=$('#modal');$('#modalBox').innerHTML=html;m.hidden=false;m.onclick=e=>{if(e.target===m||e.target.closest('[data-close]'))m.hidden=true};if(onReady)onReady($('#modalBox'))}
function confirmBox(title,txt,okTxt,fn){modal(`<h3>${esc(title)}</h3><p class="mute">${esc(txt)}</p><div class="stack"><button class="btn gold" id="mOk">${esc(okTxt)}</button><button class="btn line" data-close>Bekor qilish</button></div>`,b=>{b.querySelector('#mOk').onclick=()=>{$('#modal').hidden=true;fn()}})}
function boardVars(el,id){if(!BOARDS[id])id='classic';const b=BOARDS[id];el.style.setProperty('--lt',b[0]);el.style.setProperty('--dk',b[1]);el.className=el.className.replace(/\s?tx-\w+/g,'')+' tx-'+id}

/* ---------- ovoz ---------- */
let AC=null;
function beep(kind){if(!SET.sound)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.connect(g);g.connect(AC.destination);
  const f={move:420,cap:260,chk:660,end:520,ok:780,bad:180}[kind]||400;o.frequency.value=f;o.type=kind==='cap'?'triangle':'sine';
  const n=AC.currentTime;g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(.18,n+.01);g.gain.exponentialRampToValueAtTime(.0001,n+(kind==='end'?.5:.12));o.start(n);o.stop(n+.55)}catch(e){}}
function notify(title,body){if(!SET.notif||!document.hidden||!('Notification' in window)||Notification.permission!=='granted')return;try{new Notification(title,{body,icon:'icon-192.png'})}catch(e){}}

/* ---------- dvigatel ---------- */
let W=null,wP=null,cur=null,chain=Promise.resolve();
function engineReady(){
  if(wP)return wP;
  wP=new Promise(res=>{
    try{W=new Worker(URL.createObjectURL(new Blob(['importScripts("'+SF_URL+'");'],{type:'text/javascript'})))}catch(e){res(false);return}
    const to=setTimeout(()=>res(false),30000);
    W.onmessage=e=>{const l=String(e.data);if(cur){cur(l);return}if(l==='uciok')W.postMessage('isready');else if(l==='readyok'){clearTimeout(to);res(true)}};
    W.onerror=()=>{clearTimeout(to);res(false)};
    W.postMessage('uci');
  });
  return wP;
}
function evB(g){let s=0;const b=g.board();for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=b[r][f];if(!p)continue;let v=PVAL[p.type]*100;if(p.type!=='k'&&p.type!=='r'&&p.type!=='q')v+=(3.5-Math.abs(3.5-f))*5+(3.5-Math.abs(3.5-r))*(p.type==='p'?2:5);if(p.type==='p')v+=(p.color==='w'?6-r:r-1)*7;s+=p.color==='w'?v:-v}return g.turn()==='w'?s:-s}
function ng(g,d,a,b){if(g.in_checkmate())return -99999+(9-d);if(g.in_draw())return 0;if(!d)return evB(g);const ms=g.moves({verbose:true}).sort((x,y)=>(y.captured?PVAL[y.captured]:0)-(x.captured?PVAL[x.captured]:0));for(const m of ms){g.move(m);const v=-ng(g,d-1,-b,-a);g.undo();if(v>=b)return v;if(v>a)a=v}return a}
function fallback(fen,n){const g=new Chess(fen);const ms=g.moves({verbose:true});if(!ms.length)return{best:null,lines:[]};const r=ms.map(m=>{g.move(m);const v=-ng(g,2,-1e9,1e9);g.undo();return{cp:v,mate:null,pv:[m.from+m.to+(m.promotion||'')]}}).sort((a,b)=>b.cp-a.cp);return{best:r[0].pv[0],lines:r.slice(0,n)}}
function analyze(fen,o){
  o=Object.assign({multipv:3,skill:20,t:900},o);
  const job=chain.then(async()=>{
    if(new Chess(fen).game_over())return{best:null,lines:[]};
    const ok=await engineReady();if(!ok)return fallback(fen,o.multipv);
    return new Promise(res=>{
      const lines=[];
      cur=l=>{
        if(l.startsWith('info')&&l.includes(' pv ')){const m=l.match(/ multipv (\d+)/),sc=l.match(/ score (cp|mate) (-?\d+)/);if(sc&&!/bound/.test(l)){const i=m?+m[1]-1:0;const dp=l.match(/ depth (\d+)/);lines[i]={d:dp?+dp[1]:0,cp:sc[1]==='cp'?+sc[2]:null,mate:sc[1]==='mate'?+sc[2]:null,pv:l.split(' pv ')[1].trim().split(' ')}}}
        else if(l.startsWith('bestmove')){cur=null;res({best:l.split(' ')[1],lines:lines.filter(Boolean)})}
      };
      W.postMessage('setoption name MultiPV value '+o.multipv);W.postMessage('setoption name Skill Level value '+o.skill);
      W.postMessage('position fen '+fen);W.postMessage(o.depth?'go depth '+o.depth:'go movetime '+o.t);
    });
  });
  chain=job.catch(()=>{});return job;
}
const U=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});
const fmtEv=l=>l.mate!=null?(l.mate>0?'':'-')+'M'+Math.abs(l.mate):((l.cp>0?'+':'')+(l.cp/100).toFixed(1));
function pvSan(fen,pv,n){const g=new Chess(fen),o=[];for(const u of pv.slice(0,n||1)){const m=g.move(U(u));if(!m)break;o.push(m.san)}return o}
function explain(fen,u,an){
  const g=new Chess(fen);const m=g.move(U(u));if(!m)return'';const p=[];
  if(m.flags.includes('k')||m.flags.includes('q'))p.push("Rokirovka: shohingiz xavfsiz joyga o'tadi, ruh esa o'yinga kiradi.");
  else{
    p.push(`${NAME[m.piece][0].toUpperCase()+NAME[m.piece].slice(1)} ${m.from}dan ${m.to}ga yuradi.`);
    if(m.captured)p.push(`Bu yurish bilan raqibning ${ACC2[m.captured]} olasiz.`);
    if(m.promotion)p.push('Piyoda yangi donaga aylanadi.');
    if(!m.captured&&m.piece==='p'&&['d4','e4','d5','e5'].includes(m.to))p.push("Markazni egallaydi, bu o'yinning boshida muhim.");
    if(!m.captured&&(m.piece==='n'||m.piece==='b')&&(m.from[1]==='1'||m.from[1]==='8'))p.push("Donangizni o'yinga olib chiqadi, bu rivojlantirish deyiladi.");
  }
  if(g.in_checkmate())p.push("Bu mat, o'yin yutildi!");else if(g.in_check())p.push('Raqib shohiga shox beradi.');
  const l=an.lines[0];
  if(l){if(l.mate!=null)p.push(l.mate>0?`Mat topilgan: ${l.mate} yurishda mat qilish mumkin.`:`Ehtiyot bo'ling, raqibda ${-l.mate} yurishlik mat xavfi bor.`);
    else{const c=l.cp;p.push(c>300?'Sizda katta ustunlik bor, ehtiyotkor davom eting.':c>100?'Siz biroz ustunsiz.':c>-100?'Pozitsiya taxminan teng.':c>-300?"Pozitsiya biroz qiyin, himoyaga e'tibor bering.":"Qiyin vaziyat, eng avval o'z donalaringizni himoya qiling.")}}
  return p.join(' ');
}

/* ---------- marshrutlar ---------- */
const VIEWS=['welcome','home','play','bot','top','tours','tour','shop','profile','friends','chat','puzzles','learn','checkers','ckgame','clubs','club','settings','auth','game','admin'];
const TABOF={home:'home',welcome:'home',top:'top',tours:'tours',tour:'tours',shop:'shop',profile:'profile'};
const TABVIEWS=['home','welcome','top','tours','shop'];
let curView='';
function show(v){curView=v;VIEWS.forEach(x=>$('#v-'+x).hidden=x!==v);
  const tab=TABOF[v];$$('#tabbar a').forEach(a=>a.classList.toggle('on',a.dataset.r===tab&&!(v==='profile'&&!isMyProfile)));
  $('#backBtn').hidden=TABVIEWS.includes(v)||(v==='profile'&&isMyProfile);
  $('#annBanner').hidden=!(ANN&&(v==='home'||v==='welcome'));$('#annBanner').textContent=ANN;
  window.scrollTo(0,0)}
let isMyProfile=false;
function go(h){if(location.hash===h)route();else location.hash=h}
$('#backBtn').onclick=()=>{if(history.length>1)history.back();else go('#/')};
let leave=[];
function onLeave(fn){leave.push(fn)}
async function route(){
  leave.forEach(f=>{try{f()}catch(e){}});leave=[];stopGame();
  const [path,q]=location.hash.replace(/^#\/?/,'').split('?');const parts=path.split('/');const r=parts[0]||'';const arg=parts[1]?decodeURIComponent(parts[1]):'';
  isMyProfile=false;
  if(r===''){if(!ME&&hasSrv){show('welcome');loadWelcome()}else{show('home');loadHome()}return}
  if(r==='play'){show('play');startLobby();return}
  if(r==='bot'){show('bot');renderBot();return}
  if(r==='top'){show('top');loadTop();return}
  if(r==='tours'){if(q==='hall')tourSeg='hall';show('tours');loadTours();return}
  if(r==='t'&&arg){show('tour');loadTour(arg);return}
  if(r==='shop'){if(needLogin())return;show('shop');loadShop();return}
  if(r==='me'){if(needLogin())return;go('#/u/'+encodeURIComponent(ME.username));return}
  if(r==='u'&&arg){isMyProfile=!!(ME&&ME.username.toLowerCase()===arg.toLowerCase());show('profile');loadProfile(arg,q);return}
  if(r==='friends'){if(needLogin())return;show('friends');loadFriends();return}
  if(r==='chat'&&arg){if(needLogin())return;show('chat');openChat(arg);return}
  if(r==='puzzles'){show('puzzles');loadPuzzles(q);return}
  if(r==='pz'&&arg){show('game');openPuzzle(arg);return}
  if(r==='rush'){show('game');startRush();return}
  if(r==='checkers'){show('checkers');loadCheckers(q);return}
  if(r==='ck'&&arg){show('ckgame');openCk(arg);return}
  if(r==='clubs'){show('clubs');loadClubs();return}
  if(r==='club'&&arg){show('club');loadClub(arg);return}
  if(r==='learn'){if(arg){show('game');openLesson(arg,parts[2]!=null?+parts[2]:null)}else{show('learn');loadLearn()}return}
  if(r==='settings'){show('settings');loadSettings();return}
  if(r==='admin'){if(!ME||!ME.is_admin){toast('Faqat admin uchun');go('#/');return}show('admin');loadAdmin(q||'dash');return}
  if(r==='g'&&arg){if(!hasSrv){go('#/');return}show('game');openLive(arg).then(()=>{if(q==='ana'&&ME&&ME.is_admin&&GS&&GS.id===arg&&GS.g&&GS.g.status!=='active'&&GS.g.status!=='waiting')runAnalysis()});return}
  if(r==='login'){showAuth(null,q==='up'?'up':'in');return}
  go('#/');
}
addEventListener('hashchange',route);

/* ---------- kirish ---------- */
let authTab='in';
function showAuth(redirect,tab){if(redirect)pending=redirect;show('auth');setAuthTab(tab||authTab)}
function needLogin(){if(!hasSrv){toast('Server ulanmagan');go('#/');return true}if(!ME){pending=location.hash||'#/';showAuth(pending);toast("Avval kiring yoki ro'yxatdan o'ting");return true}return false}
function setAuthTab(x){authTab=x;$$('#v-auth .seg button').forEach(b=>b.classList.toggle('on',b.dataset.t===x));$('#aBtn').textContent=t(x==='in'?'login':'register');$('#aPass').autocomplete=x==='in'?'current-password':'new-password';$('#aCountryL').hidden=x!=='up';$('#aNote').textContent=x==='up'?"Foydalanuvchi nomi 3-20 ta lotin harfi, raqam yoki _. Parolni unutsangiz, admin yangi parol berishi mumkin.":'';$('#aErr').textContent='';updSoc()}
$$('#v-auth .seg button').forEach(b=>b.onclick=()=>setAuthTab(b.dataset.t));
$('#aCountry').innerHTML=COUNTRIES.map(c=>`<option value="${c[0]}">${flag(c[0])} ${esc(c[1])}</option>`).join('');
$('#authForm').onsubmit=async e=>{
  e.preventDefault();if(!hasSrv){$('#aErr').textContent='Server ulanmagan';return}
  const u=$('#aUser').value.trim(),p=$('#aPass').value,er=$('#aErr'),btn=$('#aBtn');er.textContent='';
  if(!/^[A-Za-z0-9_]{3,20}$/.test(u)){er.textContent="Nom 3-20 ta lotin harfi, raqam yoki _ bo'lishi kerak";return}
  if(p.length<6){er.textContent="Parol kamida 6 ta belgi bo'lsin";return}
  btn.disabled=true;
  try{
    const email=u.toLowerCase()+'@shaxmat.app';
    if(authTab==='up'){
      const {data,error}=await sb.auth.signUp({email,password:p,options:{data:{username:u}}});
      if(error)throw new Error(/database|saving/i.test(error.message)?"Bu nom band yoki noto'g'ri":/registered|exists/i.test(error.message)?'Bu nom band':error.message);
      if(!data.session)throw new Error("Server email tasdiqlashni talab qilmoqda. SETUP.md bo'yicha 'Confirm email' ni o'chiring.");
      try{await rpc('update_profile',{p_country:$('#aCountry').value})}catch(x){}
    }else{
      const {error}=await sb.auth.signInWithPassword({email,password:p});
      if(error)throw new Error(/invalid/i.test(error.message)?"Nom yoki parol noto'g'ri":error.message);
    }
    $('#aPass').value='';
    await loadMe();const tg=pending||'#/';pending=null;go(tg);
  }catch(x){er.textContent=errMsg(x)}finally{btn.disabled=false}
};
/* ---------- Face ID (passkey) va Google ---------- */
async function authApi(path,body){
  const {data:{session}}=await sb.auth.getSession();
  const r=await fetch(cfg.url+'/auth/v1'+path,{method:body?'POST':'GET',cache:'no-store',headers:{'content-type':'application/json',apikey:cfg.anonKey,...(session?{authorization:'Bearer '+session.access_token}:{})},body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.msg||j.message||('Xato '+r.status));return j}
async function useSession(j){
  const {error}=await sb.auth.setSession({access_token:j.access_token,refresh_token:j.refresh_token});if(error)throw new Error(error.message);
  await loadMe();const tg=pending||'#/';pending=null;go(tg)}
function pkOK(){return !!(window.PublicKeyCredential&&window.SimpleWebAuthnBrowser&&window.isSecureContext)}
function pkErr(x){const m=String(x&&x.message||x);return (x&&x.name==='NotAllowedError')||/NotAllowed|abort|cancel|timed out/i.test(m)?"Bekor qilindi":m}
function updSoc(){
  const pb=$('#pkBtn');if(!pb)return;pb.hidden=!hasSrv||!pkOK();$('#socBox').hidden=!hasSrv;
  $('#pkTxt').textContent=authTab==='up'?"Face ID bilan ro'yxatdan o'tish":'Face ID bilan kirish';
  $('#pkNote').textContent=!hasSrv?'':authTab==='up'?"Nom yozing va shu tugmani bosing. Parol kerak emas, kalit iCloud (yoki Google) da saqlanadi.":"iPhone'da Face ID / Touch ID, Androidda barmoq izi.";
  initGoogle()}
$('#pkBtn').onclick=async()=>{
  const er=$('#aErr');er.textContent='';const b=$('#pkBtn');b.disabled=true;
  try{
    if(authTab==='up'){
      const u=$('#aUser').value.trim();if(!/^[A-Za-z0-9_]{3,20}$/.test(u)){er.textContent="Avval nom yozing: 3-20 ta lotin harfi, raqam yoki _";$('#aUser').focus();return}
      const o=await authApi('/passkey/options',{mode:'signup',username:u,country:$('#aCountry').value});
      const resp=await SimpleWebAuthnBrowser.startRegistration({optionsJSON:o.options});
      await useSession(await authApi('/passkey/verify',{ticket:o.ticket,response:resp}));toast("Xush kelibsiz! Endi Face ID bilan kirasiz")
    }else{
      const o=await authApi('/passkey/options',{mode:'login'});
      const resp=await SimpleWebAuthnBrowser.startAuthentication({optionsJSON:o.options});
      await useSession(await authApi('/passkey/verify',{ticket:o.ticket,response:resp}))}
  }catch(x){er.textContent=pkErr(x)}finally{b.disabled=false}};
async function addPasskey(){
  try{const o=await authApi('/passkey/options',{mode:'add'});const resp=await SimpleWebAuthnBrowser.startRegistration({optionsJSON:o.options});
    await authApi('/passkey/verify',{ticket:o.ticket,response:resp});toast("Face ID qo'shildi. Endi parolsiz kira olasiz");loadSettings()}
  catch(x){toast(/exclude|already|InvalidState/i.test(String(x&&x.name)+String(x&&x.message))?"Bu qurilmada Face ID allaqachon qo'shilgan":pkErr(x))}}
let gLoaded=null,gMode='login';
function loadGsi(){if(gLoaded)return gLoaded;gLoaded=new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=res;sc.onerror=()=>{gLoaded=null;rej(new Error("Google ochilmadi"))};document.head.appendChild(sc)});return gLoaded}
async function initGoogle(){
  const box=$('#gBtn');if(!box)return;if(!hasSrv||!cfg.googleClientId){box.hidden=true;return}
  try{await loadGsi();gMode='login';google.accounts.id.initialize({client_id:cfg.googleClientId,callback:onGoogle,ux_mode:'popup',auto_select:false});
    box.hidden=false;box.innerHTML='';google.accounts.id.renderButton(box,{theme:'filled_black',size:'large',shape:'pill',text:authTab==='up'?'signup_with':'signin_with',width:Math.min(380,box.clientWidth||320),locale:SET.lang==='en'?'en':SET.lang==='ru'?'ru':'uz'})}
  catch(e){box.hidden=true}}
async function onGoogle(r){
  const er=$('#aErr');if(er)er.textContent='';
  try{
    if(gMode==='link'){gMode='login';await authApi('/google',{credential:r.credential,link:true});toast('Google hisob ulandi');$('#modal').hidden=true;loadSettings();return}
    let j=await authApi('/google',{credential:r.credential,country:$('#aCountry').value});
    if(j.need_username)j=await googleName(j);if(j&&j.access_token){await useSession(j);toast('Xush kelibsiz!')}
  }catch(x){if(er&&curView==='auth')er.textContent=errMsg(x);else toast(errMsg(x))}}
function googleName(j){return new Promise(res=>{
  modal(`<h3 style="margin-top:0">Nom tanlang</h3><p class="mute">Saytda shu nom bilan ko'rinasiz. 3-20 ta lotin harfi, raqam yoki _.</p>
    <label class="f"><span>${t('username')}</span><input id="gName" maxlength="20" autocapitalize="none" value="${esc(j.suggest||'')}"></label>
    <div class="err" id="gErr">${esc(j.error||'')}</div><div class="row" style="margin-top:10px"><button class="btn gold" id="gOk">Davom etish</button><button class="btn line" data-close>Bekor</button></div>`,box=>{
    let tk=j.ticket;
    box.querySelector('#gOk').onclick=async()=>{const n=box.querySelector('#gName').value.trim(),ge=box.querySelector('#gErr');if(!/^[A-Za-z0-9_]{3,20}$/.test(n)){ge.textContent="Nom 3-20 ta lotin harfi, raqam yoki _ bo'lishi kerak";return}
      try{const k=await authApi('/google',{ticket:tk,username:n,country:$('#aCountry').value});if(k.need_username){tk=k.ticket;ge.textContent=k.error||'Bu nom band';return}$('#modal').hidden=true;res(k)}catch(x){ge.textContent=errMsg(x)}};
  })})}
async function linkGoogle(){
  if(!cfg.googleClientId){toast('Google kirish hali sozlanmagan');return}
  modal(`<h3 style="margin-top:0">Google hisobni ulash</h3><p class="mute">Keyin shu Google hisob bilan bir bosishda kirasiz.</p><div id="gLinkBtn" style="display:flex;justify-content:center;min-height:44px"></div><div class="row" style="margin-top:10px"><button class="btn line" data-close>Bekor</button></div>`,async box=>{
    try{await loadGsi();gMode='link';google.accounts.id.initialize({client_id:cfg.googleClientId,callback:onGoogle,ux_mode:'popup'});google.accounts.id.renderButton(box.querySelector('#gLinkBtn'),{theme:'filled_black',size:'large',shape:'pill',text:'continue_with'})}catch(e){toast(errMsg(e))}})}
async function loadMe(){
  if(!hasSrv){ME=null;renderTop();return}
  const {data:{session}}=await sb.auth.getSession();
  if(!session){ME=null;MYITEMS=new Set();renderTop();return}
  const [{data},{data:it}]=await Promise.all([sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle(),sb.from('user_items').select('item').eq('uid',session.user.id)]);
  ME=data||null;MYITEMS=new Set((it||[]).map(x=>x.item));renderTop();
  if(ME){setTimeout(heartbeat,300);if(!hbT)hbT=setInterval(()=>{if(!document.hidden)heartbeat()},30000);dailyCheckin();applyRef()}
}
/* ---------- kunlik vazifalar, seriya, taklif ---------- */
(()=>{const m=(location.search+location.hash).match(/[?&]ref=([A-Za-z0-9_]{3,20})/);if(m)LS.set('ref',m[1])})();
async function applyRef(){const r=LS.get('ref',null);if(!r||!ME)return;try{if(await rpc('set_referrer',{p_name:r}))toast(`${r} taklifi qabul qilindi: 3 ta o'yindan keyin ikkalangizga +50 tanga`)}catch(e){}LS.set('ref',null)}
let checkedIn=false;
async function dailyCheckin(){if(checkedIn||!ME)return;checkedIn=true;try{const r=await rpc('daily_checkin');if(r.gain){ME.coins+=r.gain;renderTop();toast(`🔥 ${r.streak} kunlik seriya! +${r.gain} tanga`);if(curView==='home')renderDaily()}}catch(e){}}
async function renderDaily(){const B=$('#dailyBox');if(!B)return;if(!ME||!hasSrv){B.innerHTML='';return}
  let d;try{d=await rpc('daily_status')}catch(e){B.innerHTML='';return}
  const fl=Math.min(d.streak||0,7);const link=location.origin+location.pathname+'?ref='+encodeURIComponent(ME.username);
  B.innerHTML=`<div class="dcard"><div class="dh"><div><h3>Kunlik vazifalar</h3><small class="mute">Har kuni yangilanadi, Toshkent vaqti bilan 00:00 da</small></div>
    <div class="strk" title="Ketma-ket kunlar"><span class="fl">🔥</span><b>${d.streak||0}</b><small>kun</small></div></div>
    <div class="sdots">${Array.from({length:7},(_,i)=>`<i class="${i<fl?'on':''}">${(i+1)*5}</i>`).join('')}</div>
    ${d.tasks.map(x=>{const pc=Math.round(x.done/x.goal*100),ok=x.done>=x.goal;return`<div class="dt${x.claimed?' cl':''}"><div class="grow"><b>${esc(x.name)}</b><div class="pb"><i style="width:${pc}%"></i></div><small class="mute">${x.done}/${x.goal}</small></div>
      ${x.claimed?'<span class="sst on">'+svg('check')+'Olindi</span>':ok?`<button class="btn gold sm" data-dc="${x.key}">${svg('coin')}+${x.coins}</button>`:`<span class="pr">${svg('coin')}${x.coins}</span>`}</div>`}).join('')}
  </div>
  <div class="dcard inv"><div class="grow"><h3>🎁 Do'stni taklif qiling</h3><small class="mute">Do'stingiz havola orqali kelib 3 ta reytingli o'yin o'ynasa, ikkalangizga +50 tanga.</small><div class="mute" id="refCnt" style="font-size:12px"></div></div><button class="btn gold sm" id="invBtn">Ulashish</button></div>`;
  $$('#dailyBox [data-dc]').forEach(b=>b.onclick=async()=>{try{const g=await rpc('daily_claim',{p_task:b.dataset.dc});ME.coins+=g;renderTop();beep('ok');toast(`+${g} tanga`);renderDaily()}catch(e){toast(errMsg(e))}});
  $('#invBtn').onclick=async()=>{const txt="Global Chess'da men bilan shaxmat o'yna! Havola orqali kirsang, ikkalamizga 50 tanga:";try{if(navigator.share){await navigator.share({title:'Global Chess',text:txt,url:link});return}}catch(e){return}try{await navigator.clipboard.writeText(txt+' '+link);toast('Havola nusxalandi')}catch(e){modal(`<h3>Taklif havolasi</h3><input readonly value="${esc(link)}"><button class="btn line" data-close style="margin-top:10px">Yopish</button>`)}};
  rpc('my_referrals').then(r=>{const e=$('#refCnt');if(e&&r.total)e.textContent=`Taklif qilganlaringiz: ${r.total} ta, mukofot olingani: ${r.paid} ta`}).catch(()=>{});
}
function renderTop(){
  const w=$('#topRight');let h='';
  if(ME){
    h+=`<a class="coins" href="#/shop" aria-label="Tangalar">${svg('coin')}<span id="topCoins">${ME.coins}</span></a>`;
    h+=`<a class="ib" href="#/friends" aria-label="Xabarlar">${svg('chat')}${HB.unread+HB.requests?`<b class="badge">${HB.unread+HB.requests}</b>`:''}</a>`;
    if(ME.is_admin)h+=`<a class="ib" href="${HB.flags?'#/admin?flags':'#/admin'}" aria-label="Admin">${svg('shield')}${HB.flags?`<b class="badge red">${HB.flags}</b>`:''}</a>`;
  }else if(hasSrv)h+=`<a class="btn gold sm" href="#/login">${t('login')}</a>`;
  h+=`<a class="ib" href="#/settings" aria-label="${t('settings')}">${svg('gear')}</a>`;
  w.innerHTML=h;
  const fb=$('#frBadge');if(fb){fb.hidden=!(HB.unread+HB.requests);fb.textContent=HB.unread+HB.requests}
}
let hbT=null,warnOpen=false;
async function showWarnings(){if(warnOpen||!ME)return;let w=[];try{w=await rpc('my_warnings')}catch(e){return}if(!w||!w.length)return;const x=w[0];warnOpen=true;
  modal(`<div class="warnm"><div class="wi">⚠️</div><h3>Admin ogohlantirishi</h3><p>${esc(x.body)}</p><small class="mute">${new Date(x.created_at).toLocaleString()}</small><button class="btn gold" id="wOk">Tushundim</button></div>`,b=>{
    $('#modal').onclick=null;b.querySelector('#wOk').onclick=async()=>{try{await rpc('warning_seen',{p_id:x.id})}catch(e){}$('#modal').hidden=true;warnOpen=false;setTimeout(showWarnings,400)}})}
async function heartbeat(){
  if(!ME)return;
  try{const r=await rpc('heartbeat');const prev=HB.unread,pf=HB.flags||0;HB=r;if(ME.coins!==r.coins){ME.coins=r.coins}
    if(ME.is_admin){try{HB.flags=await rpc('admin_flag_count')}catch(e){HB.flags=0}if(HB.flags>pf){toast(`⚠️ Yangi shubhali holat: ${HB.flags} ta`);notify('Global Chess','Yangi shubhali o\'yinchi aniqlandi')}const fb=$('#flBadge');if(fb){fb.hidden=!HB.flags;fb.textContent=HB.flags}}
    renderTop();if(r.unread>prev)notify('Global Chess','Sizga yangi xabar keldi');showWarnings()}catch(e){}
}
if(hasSrv)sb.auth.onAuthStateChange((ev)=>{
  if(ev==='INITIAL_SESSION'||ev==='SIGNED_IN'||ev==='TOKEN_REFRESHED')return;
  // supabase qulfi ichida getSession chaqirmaslik uchun keyinroq
  setTimeout(async()=>{await loadMe();if(ev==='SIGNED_OUT')go('#/')},0);
});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e});
async function loadSettingsAnn(){if(!hasSrv)return;try{const {data}=await sb.from('app_settings').select('value').eq('key','announcement').maybeSingle();ANN=(data&&data.value)||'';$('#annBanner').hidden=!(ANN&&(curView==='home'||curView==='welcome'));$('#annBanner').textContent=ANN}catch(e){}}
async function loadOnline(){if(!hasSrv)return null;try{ONLINE=await rpc('online_count')}catch(e){}return ONLINE}

/* ---------- xush kelibsiz va asosiy ---------- */
async function loadWelcome(){
  const n=await loadOnline();let users=null;
  try{const {count}=await sb.from('profiles').select('id',{count:'exact',head:true});users=count}catch(e){}
  $('#wStats').innerHTML=(users!=null?`<div><b>${users}</b>o'yinchi</div>`:'')+(n!=null?`<div><b>${n}</b>${t('online')}</div>`:'')+`<div><b>${PZ.length}</b>${esc(t('puzzles').toLowerCase())}</div>`;
}
async function loadHome(){
  const hc=$('#homeCard');
  if(!ME){hc.innerHTML=`${avHtml(null,'lg')}<div><h2>Mehmon</h2><div class="mute">${hasSrv?"Reyting va onlayn o'yin uchun hisob oching.":"Server ulanmagan: kompyuter bilan va masalalar ishlaydi."}</div></div>${hasSrv?`<a class="btn gold sm" href="#/login?up">${t('register')}</a>`:''}`}
  else{
    const tr=tier(ME.rating);
    hc.innerHTML=`<a href="#/me">${avHtml(ME,'lg')}</a><div><h2>${flag(ME.country)} ${nmHtml(ME,false)}</h2><div class="row" style="gap:6px;margin-top:2px"><span class="elo">${ME.rating}</span><span class="mute">ELO</span></div>
      <div class="lvl"><div class="row" style="justify-content:space-between"><small class="mute">${esc(tr.name)}</small><small class="mute">${tr.next?'+'+tr.need+' → '+esc(tr.next):''}</small></div><div class="bar"><i style="width:${tr.pct}%"></i></div></div></div>
      <div class="rk"><small class="mute">O'rin</small><b id="myRank">…</b></div>`;
    sb.from('profiles').select('id',{count:'exact',head:true}).gt('rating',ME.rating).eq('banned',false).then(({count})=>{const e=$('#myRank');if(e)e.textContent='#'+((count||0)+1)});
  }
  renderTop();
  homeLive();const HT=setInterval(homeLive,15000);onLeave(()=>clearInterval(HT));renderDaily();
  // turnir banneri
  const tb=$('#tourBanner');tb.innerHTML='';
  if(hasSrv){try{const {data}=await sb.from('tournaments').select('*').gt('ends_at',new Date().toISOString()).order('starts_at').limit(1);const x=data&&data[0];
    if(x){const live=Date.parse(x.starts_at)<=Date.now();tb.innerHTML=`<a class="tb" href="#/t/${x.id}"><div><div class="mute" style="font-weight:700;letter-spacing:.1em;font-size:12px">${live?'<span class="tag live">JONLI</span>':'TEZ ORADA'} · ${esc(TCS[x.tc].n)}</div><div class="tt">${esc(x.name)}</div>${x.prize?`<div class="pz">${esc(x.prize)}</div>`:''}<div class="mute cd" data-cd="${live?x.ends_at:x.starts_at}" data-pre="${live?'Tugashiga: ':'Boshlanishiga: '}"></div></div><div class="tbm" id="tbMeta"></div></div><svg><use href="#i-trophy"/></svg></a>`;tickCd();
      sb.from('tournament_players').select('score,p:profiles(username)',{count:'exact'}).eq('tid',x.id).order('score',{ascending:false}).limit(3).then(({data:pl,count})=>{const m=$('#tbMeta');if(!m)return;
        m.innerHTML=`<span>👥 ${count||0} ishtirokchi</span>${live&&pl&&pl.length?pl.map((r,i)=>`<span>${['🥇','🥈','🥉'][i]} ${esc(r.p?r.p.username:'?')} · ${r.score}</span>`).join(''):''}`});}
    else{const h=await rpc('hall_of_fame');const c=h.tours&&h.tours[0];if(c&&c.top&&c.top[0])tb.innerHTML=`<a class="tb" href="#/tours?hall"><div><div class="mute" style="font-weight:700;letter-spacing:.1em;font-size:12px">SO'NGGI CHEMPION</div><div class="tt">🏆 ${esc(c.top[0].username)}</div><div class="mute">${esc(c.name)} · Shon-sharaf zali →</div></div><svg><use href="#i-trophy"/></svg></a>`}}catch(e){}}
  // tavsiyalar
  const rec=[];const dp=dailyPuzzle();
  if(dp)rec.push(`<a class="ri" href="#/pz/${dp.id}"><span class="ic">${svg('puzzle')}</span><div><b>Kunlik masala</b><small>${esc(dp.title)} · +20 tanga</small></div></a>`);
  {const pr=lesProg(),nx=LES.find(l=>(pr[l.id]||0)<l.steps.length);if(nx)rec.push(`<a class="ri" href="#/learn/${nx.id}"><span class="ic">🎓</span><div><b>Shaxmat darsi: ${esc(nx.title)}</b><small>O'zbekcha interaktiv dars · +15 tanga</small></div></a>`)}
  if(ME)rec.push(`<a class="ri" href="#/clubs"><span class="ic">🛡️</span><div><b>Klublar</b><small>Jamoa tuzing yoki klubga qo'shiling, jamoaviy turnirlarda o'ynang</small></div></a>`);
  rec.push(`<a class="ri" href="#/bot"><span class="ic">${svg('bot')}</span><div><b>Kompyuter bilan mashq</b><small>4 daraja, reytingsiz</small></div></a>`);
  if(ME){try{const {data}=await sb.from('games').select('id').eq('status','active').or(`white.eq.${ME.id},black.eq.${ME.id}`).limit(1);if(data&&data[0])rec.unshift(`<a class="ri" href="#/g/${data[0].id}" style="border-color:var(--gold)"><span class="ic">${svg('bolt')}</span><div><b>O'yiningiz davom etmoqda</b><small>Qaytish uchun bosing</small></div></a>`)}catch(e){}}
  if(hasSrv){try{const {data}=await sb.from('games').select('id,tc,w:profiles!games_white_fkey(username,rating),b:profiles!games_black_fkey(username,rating)').eq('status','active').order('updated_at',{ascending:false}).limit(2);
    (data||[]).forEach(g=>rec.push(`<a class="ri" href="#/g/${g.id}"><span class="ic">${svg('globe')}</span><div><b>${esc(g.w?g.w.username:'?')} – ${esc(g.b?g.b.username:'?')}</b><small>${t('watch')} · ${esc(TCS[g.tc].n)}</small></div></a>`))}catch(e){}}
  if(ME)rec.push(`<a class="ri" href="#/shop"><span class="ic">${svg('shop')}</span><div><b>Do'kon</b><small>Avatar va doskalar, ${ME.coins} tangangiz bor</small></div></a>`);
  $('#recList').innerHTML=rec.join('');
}
$('#tQuick').onclick=async()=>{if(needLogin())return;try{const g=await rpc('quick_match',{p_tc:2,p_rated:true});go('#/g/'+g.id)}catch(e){toast(errMsg(e))}};
let cdT=null;
function tickCd(){$$('[data-cd]').forEach(e=>{const ms=Date.parse(e.dataset.cd)-Date.now();if(ms<=0){e.textContent='';return}const s=Math.floor(ms/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;e.textContent=(e.dataset.pre||'')+(d?d+' kun ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(x).padStart(2,'0')})}
cdT=setInterval(tickCd,1000);

/* ---------- lobbi ---------- */
function chips(el,items,curv,fn){el.innerHTML=items.map(([v,n,ic])=>`<button class="chip${ic?' ic':''}${curv===v?' on':''}" data-v="${v}">${ic?svg(ic):''}${esc(n)}</button>`).join('');[...el.children].forEach((b,i)=>b.onclick=()=>fn(items[i][0]))}
function renderChips(){
  chips($('#tcChips'),TCS.map((x,i)=>[i,x.n,x.ic]),LOBBY.tc,v=>{LOBBY.tc=v;renderChips()});
  chips($('#ratedChips'),[[true,'Reytingli'],[false,"Do'stona"]],LOBBY.rated,v=>{LOBBY.rated=v;renderChips()});
}
function startLobby(){
  $('#admArrBtn').hidden=!(ME&&ME.is_admin);
  renderChips();renderFil();$('#lobbyNote').textContent=hasSrv?(ME?'':"O'ynash uchun avval kiring yoki ro'yxatdan o'ting."):'Server ulanmagan.';
  if(!hasSrv){$('#openList').innerHTML='';$('#liveList').innerHTML='';return}
  loadLobby();const T=setInterval(loadLobby,4000);onLeave(()=>clearInterval(T));
}
let LQ='',LF='all',LDATA=null;
const hl=n=>{n=esc(n||'?');if(!LQ)return n;const i=n.toLowerCase().indexOf(LQ.toLowerCase());return i<0?n:n.slice(0,i)+'<mark>'+n.slice(i,i+LQ.length)+'</mark>'+n.slice(i+LQ.length)};
async function homeLive(){if(!hasSrv)return;const [n,a]=await Promise.all([loadOnline(),sb.from('games').select('id',{count:'exact',head:true}).eq('status','active').then(r=>r.count,()=>null)]);
  if(n==null&&!homeLive.r){homeLive.r=1;setTimeout(()=>{homeLive.r=0;homeLive()},2000)}const b=$('#onlineBig'),e=$('#onlineTxt');if(b)b.textContent=n!=null?n:(ONLINE??'–');if(e)e.textContent="o'yinchi onlayn"+(a!=null?` · ${a} ta o'yin ketmoqda`:'')}
async function loadLobby(){
  try{
    const [o,l,n]=await Promise.all([
      sb.from('games').select('id,tc,rated,created_at,creator,cr:profiles!games_creator_fkey(id,username,rating,avatar,vip,is_admin,country,last_seen)').eq('status','waiting').is('tid',null).order('created_at',{ascending:false}).limit(40),
      sb.from('games').select('id,tc,rated,w:profiles!games_white_fkey(username,rating),b:profiles!games_black_fkey(username,rating)').eq('status','active').order('updated_at',{ascending:false}).limit(40),loadOnline()]);
    LDATA={open:(o.data||[]).filter(g=>!ME||g.creator!==ME.id),live:l.data||[],online:n};renderLobby();
  }catch(e){}
}
function renderLobby(){if(!LDATA)return;const q=LQ.toLowerCase();
  const okF=g=>LF==='all'||(LF==='r'?g.rated:LF==='f'?!g.rated:+LF===g.tc);
  const open=LDATA.open.filter(g=>okF(g)&&(!q||(g.cr&&g.cr.username.toLowerCase().includes(q))));
  const live=LDATA.live.filter(g=>okF(g)&&(!q||[g.w,g.b].some(x=>x&&x.username.toLowerCase().includes(q))));
  $('#lStat').innerHTML=`<span><i class="ldot"></i>${LDATA.online??'–'} onlayn</span><span>${svg('swords')}${LDATA.open.length} ochiq o'yin</span><span>${svg('eye')}${LDATA.live.length} ta o'yin ketmoqda</span>`;
  $$('#lStat svg').forEach(e=>{e.style.width='16px';e.style.height='16px'});
  $('#oCnt').textContent=open.length;$('#lCnt').textContent=live.length;
  $('#openList').innerHTML=open.length?`<div class="list">${open.map(g=>`<div class="li">${avHtml(g.cr,'sm')}<div class="grow">${flag(g.cr&&g.cr.country)} <b>${hl(g.cr&&g.cr.username)}</b> <small>${g.cr?g.cr.rating:''} · ${esc(TCS[g.tc].n)} · ${g.rated?'reytingli':"do'stona"}</small></div><button class="btn gold sm" data-j="${g.id}">${t('join')}</button></div>`).join('')}</div>`
    :`<p class="mute">${q||LF!=='all'?"Bunday ochiq o'yin topilmadi.":"Hozircha ochiq o'yin yo'q. \"Raqib topish\" ni bosing, raqib kelishi bilan boshlanadi."}</p>`;
  $$('#openList [data-j]').forEach(b=>b.onclick=()=>joinGame(b.dataset.j));
  $('#liveList').innerHTML=live.length?`<div class="list">${live.map(g=>`<div class="li"><div class="grow"><b>${hl(g.w&&g.w.username)}</b> <small style="display:inline">${g.w?g.w.rating:''}</small> – <b>${hl(g.b&&g.b.username)}</b> <small style="display:inline">${g.b?g.b.rating:''}</small><small>${esc(TCS[g.tc].n)}</small></div><a class="btn line sm" href="#/g/${g.id}">${t('watch')}</a></div>`).join('')}</div>`:`<p class="mute">${q?'Topilmadi.':"Hozir o'yin yo'q."}</p>`;
}
let LPT=null;
async function lobbyPlayers(){const q=LQ.replace(/[%*,()]/g,'');const box=$('#lPlayers');if(!box)return;if(q.length<2){box.innerHTML='';return}
  const {data}=await sb.from('profiles').select('id,username,rating,avatar,vip,is_admin,country,last_seen').ilike('username','%'+q+'%').order('last_seen',{ascending:false}).limit(6);
  const ps=(data||[]).filter(p=>!ME||p.id!==ME.id);
  box.innerHTML=ps.length?`<div class="lab">O'yinchilar</div><div class="list" style="margin-bottom:8px">${ps.map((p,i)=>`<div class="li">${avHtml(p,'sm')}<div class="grow">${flag(p.country)} <b>${hl(p.username)}</b><small>${p.rating} · ${isOn(p)?'<span style="color:var(--good)">onlayn</span>':ago(p.last_seen)}</small></div><a class="btn line sm" href="#/u/${encodeURIComponent(p.username)}">Profil</a><button class="btn gold sm" data-ch="${i}">Chaqirish</button></div>`).join('')}</div>`:'';
  $$('#lPlayers [data-ch]').forEach(b=>b.onclick=()=>{if(needLogin())return;inviteToGame(ps[+b.dataset.ch])})}
$('#lQ').oninput=e=>{LQ=e.target.value.trim();renderLobby();clearTimeout(LPT);LPT=setTimeout(lobbyPlayers,300)};
function renderFil(){chips($('#lFil'),[['all','Hammasi'],['r','Reytingli'],['f',"Do'stona"]],LF,v=>{LF=v;renderFil();renderLobby()})}
async function joinGame(id){if(needLogin())return;try{await rpc('join_game',{p_id:id});go('#/g/'+id)}catch(e){toast(errMsg(e));loadLobby()}}
$('#quickBtn').onclick=async()=>{if(needLogin())return;const b=$('#quickBtn');b.disabled=true;try{const g=await rpc('quick_match',{p_tc:LOBBY.tc,p_rated:LOBBY.rated});go('#/g/'+g.id)}catch(e){toast(errMsg(e))}finally{b.disabled=false}};
$('#admArrBtn').onclick=async()=>{if(needLogin()||!ME.is_admin)return;const b=$('#admArrBtn');b.disabled=true;try{const g=await rpc('quick_match',{p_tc:LOBBY.tc,p_rated:false});go('#/g/'+g.id)}catch(e){toast(errMsg(e))}finally{b.disabled=false}};
$('#friendBtn').onclick=async()=>{if(needLogin())return;const b=$('#friendBtn');b.disabled=true;try{const g=await rpc('create_game',{p_tc:LOBBY.tc,p_rated:LOBBY.rated,p_color:'r'});go('#/g/'+g.id)}catch(e){toast(errMsg(e))}finally{b.disabled=false}};

/* ---------- bot ---------- */
function renderBot(){
  chips($('#lvlChips'),LV.map((l,i)=>[i,l.n]),BOT.lvl,v=>{BOT.lvl=v;renderBot()});
  chips($('#colChips'),[['w','Oq'],['b','Qora'],['r','Tasodifiy']],BOT.col,v=>{BOT.col=v;renderBot()});
}
$('#pStart').onclick=()=>startPractice();

/* ---------- reyting ---------- */
let topSeg='g';
$$('#topSeg button').forEach(b=>b.onclick=()=>{topSeg=b.dataset.s;$$('#topSeg button').forEach(x=>x.classList.toggle('on',x===b));loadTop()});
async function loadTop(){
  const L=$('#topList'),P=$('#podium');
  if(!hasSrv){P.innerHTML='';L.innerHTML='<p class="mute">Server ulanmagan.</p>';return}
  L.innerHTML='<p class="mute">Yuklanmoqda</p>';
  if(topSeg==='s'){P.innerHTML='';L.innerHTML=await ckTopHtml();return}
  if(topSeg==='k'){P.innerHTML='';try{const cl=await rpc('club_list');L.innerHTML=cl.length?cl.map((c,i)=>`<a class="li" href="#/club/${c.id}" style="text-decoration:none;color:inherit"><span class="rkn">${i<3?['🥇','🥈','🥉'][i]:i+1}</span>${avHtml({avatar:c.emblem},'sm')}<div class="grow"><b>${esc(c.name)}</b> <span class="ctag">${esc(c.tag)}</span><small>${c.members} a'zo · jamoaviy ochko ${c.pts}</small></div><span class="val">${c.power}</span></a>`).join('')+'<p class="mute" style="padding:8px">Kuch = eng kuchli 5 a\'zoning o\'rtacha reytingi. <a href="#/clubs">Barcha klublar →</a></p>':'<p class="mute">Hali klub yo\'q. <a href="#/clubs">Birinchi klubni oching →</a></p>'}catch(e){L.innerHTML=`<p class="err">${esc(errMsg(e))}</p>`}return}
  const key=topSeg==='p'?'puzzles':'rating';
  let q=sb.from('profiles').select(PCOLS+',games,wins,losses,draws,puzzles').eq('banned',false).order(key,{ascending:false}).limit(100);
  if(topSeg==='c'){if(!ME){L.innerHTML='<p class="mute">Davlat reytingi uchun kiring.</p>';P.innerHTML='';return}q=q.eq('country',ME.country)}
  const {data,error}=await q;if(error){L.innerHTML='<p class="mute">Yuklab bo\'lmadi.</p>';return}
  const d=data||[],val=p=>topSeg==='p'?p.puzzles:p.rating;
  const pod=(p,i)=>p?`<a class="pod p${i+1}" href="#/u/${encodeURIComponent(p.username)}">${i===0?`<svg style="width:30px;height:30px"><use href="#i-crown"/></svg>`:''}${avHtml(p,i===0?'lg':'')}<span class="pn">${i+1}</span><b>${flag(p.country)} ${esc(p.username)}</b><span class="elo" style="font-size:18px">${val(p)}</span></a>`:'<div></div>';
  P.innerHTML=d.length?pod(d[1],1)+pod(d[0],0)+pod(d[2],2):'';
  L.innerHTML=d.length>3?d.slice(3).map((p,i)=>`<div class="li"${ME&&p.id===ME.id?' style="background:rgba(226,176,74,.08);border-radius:10px"':''}><span class="rkn">${i+4}</span>${avHtml(p,'sm')}<div class="grow">${flag(p.country)} ${nmHtml(p)}<small>${p.games} o'yin · ${p.wins}/${p.draws}/${p.losses}</small></div><span class="val">${val(p)}</span></div>`).join(''):(d.length?'':'<p class="mute">Hali o\'yinchi yo\'q.</p>');
}

/* ---------- turnirlar ---------- */
const tStat=x=>{const n=Date.now();return n<Date.parse(x.starts_at)?'soon':n<Date.parse(x.ends_at)?'live':'done'};
function stageTag(x){return x.team?'<span class="tag blue">JAMOAVIY</span> ':x.practice?'<span class="tag">MASHQ</span> ':x.stage==='qual'?'<span class="tag">SARALASH</span> ':x.stage==='final'?'<span class="tag gold">FINAL</span> ':''}
function prizeStr(){return [1,2,3].map(i=>{const v=$('#tP'+i).value.trim();return v?i+"-o'rin "+v:''}).filter(Boolean).join(', ')}
function locAdd(v,min){const d=new Date(new Date(v).getTime()+min*60000);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
let tourSeg='list';
async function loadHall(B){B.innerHTML='<p class="mute">Yuklanmoqda</p>';const h=await rpc('hall_of_fame');const M=['🥇','🥈','🥉'];
  const pod=(title,ic,arr,unit)=>`<div class="hof"><h3>${ic} ${title}</h3>${arr.length?`<div class="hpod">${[1,0,2].filter(i=>arr[i]).map(i=>`<a class="pd p${i}" href="#/u/${encodeURIComponent(arr[i].username)}">${avHtml(arr[i],i?'':'lg')}<b>${esc(arr[i].username)}</b><small>${arr[i].v} ${unit}</small><span>${M[i]}</span></a>`).join('')}</div>`:'<p class="mute">Hali yo\'q</p>'}</div>`;
  B.innerHTML=`<div class="hofg">${pod('Eng yuqori reyting','👑',h.rating,'ELO')}${pod('Masala yugurish rekordi','⚡',h.rush,'ta')}${pod('Eng uzun seriya','🔥',h.streak,'kun')}${pod("Eng ko'p masala",'🧩',h.puzzles,'ta')}</div>
   <h2 class="sec">Turnir g'oliblari</h2>${h.tours.length?h.tours.map(t=>`<a class="tc hoft" href="#/t/${t.id}"><div class="row" style="justify-content:space-between"><b>${stageTag(t)}${esc(t.name)}</b><small class="mute">${new Date(t.ends_at).toLocaleDateString()}</small></div>
     ${t.prize&&!t.practice?`<small class="mute">🏆 ${esc(t.prize)}</small>`:''}<div class="hw">${(t.top||[]).map((w,i)=>`<span>${M[i]} ${avHtml(w,'sm')} ${esc(w.username)} <small class="mute">${w.score} ochko</small></span>`).join('')}</div></a>`).join(''):'<p class="mute">Hali tugagan turnir yo\'q.</p>'}`}
async function loadTours(){
  $$('#tourSeg button').forEach(b=>{b.classList.toggle('on',b.dataset.s===tourSeg);b.onclick=()=>{tourSeg=b.dataset.s;loadTours()}});
  const B=$('#tourList');if(!hasSrv){B.innerHTML='<p class="mute">Server ulanmagan.</p>';return}
  if(tourSeg==='hall'){try{await loadHall(B)}catch(e){B.innerHTML=`<p class="err">${esc(errMsg(e))}</p>`}return}
  B.innerHTML='<p class="mute">Yuklanmoqda</p>';
  const since=new Date(Date.now()-14*86400000).toISOString();
  const [{data},{data:cnt}]=await Promise.all([sb.from('tournaments').select('*').gt('ends_at',since).order('starts_at',{ascending:false}).limit(40),sb.from('tournament_players').select('tid')]);
  const c={};(cnt||[]).forEach(x=>c[x.tid]=(c[x.tid]||0)+1);
  const d=(data||[]).sort((a,b)=>{const o={live:0,soon:1,done:2};return o[tStat(a)]-o[tStat(b)]||Date.parse(a.starts_at)-Date.parse(b.starts_at)});
  B.innerHTML=d.length?d.map(x=>{const s=tStat(x);return`<a class="tc${s==='live'?' live':''}" href="#/t/${x.id}"><div class="row" style="justify-content:space-between"><span class="tag ${s==='live'?'live':s==='soon'?'gold':''}">${s==='live'?'JONLI':s==='soon'?'TEZ ORADA':'TUGADI'}</span><span class="mute">${stageTag(x)}${esc(TCS[x.tc].n)} · ${c[x.id]||0} o'yinchi</span></div><div class="tt">${esc(x.name)}</div>${x.prize?`<div class="prize">🏆 ${esc(x.prize)}</div>`:''}${s!=='done'?`<div class="mute cd" data-cd="${s==='live'?x.ends_at:x.starts_at}" data-pre="${s==='live'?'Tugashiga: ':'Boshlanishiga: '}"></div>`:`<div class="mute">${new Date(x.ends_at).toLocaleString()}</div>`}</a>`}).join(''):`<div class="card"><p class="mute" style="margin:0">Hozircha turnir yo'q. Admin yangi turnir e'lon qilganda shu yerda chiqadi.</p></div>`;
  tickCd();
}
async function loadTour(id){
  const B=$('#tourBox');B.innerHTML='<p class="mute">Yuklanmoqda</p>';
  const draw=async()=>{
    let [{data:x},{data:pl}]=await Promise.all([sb.from('tournaments').select('*').eq('id',id).maybeSingle(),sb.from('tournament_players').select('*').eq('tid',id).order('score',{ascending:false}).order('wins',{ascending:false}).order('joined_at')]);
    if(curView!=='tour')return;
    if(!x){B.innerHTML='<p>Turnir topilmadi.</p>';return}
    if(x.stage==='final'&&!x.seeded){try{if(await rpc('tour_seed',{p_tid:id})>0)x.seeded=true}catch(e){}}
    let other=null;if(x.stage==='qual'){const {data:f}=await sb.from('tournaments').select('*').eq('parent',id).maybeSingle();other=f}else if(x.stage==='final'&&x.parent){const {data:q}=await sb.from('tournaments').select('*').eq('id',x.parent).maybeSingle();other=q}
    const {data:pl2}=x.stage==='final'?await sb.from('tournament_players').select('*').eq('tid',id).order('score',{ascending:false}).order('wins',{ascending:false}).order('joined_at'):{data:pl};
    pl=pl2;
    const nm=await names((pl||[]).map(p=>p.uid));const s=tStat(x);const mine=ME&&(pl||[]).some(p=>p.uid===ME.id);
    const N=x.final_size||8;
    const stageInfo=x.stage==='qual'?`<div class="stg"><b>1-bosqich: Saralash.</b> Eng yaxshi ${N} kishi avtomatik finalga chiqadi.${other?` <a href="#/t/${other.id}">Final: ${new Date(other.starts_at).toLocaleString([], {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} →</a>${other.prize?`<br>Final sovrini: 🏆 ${esc(other.prize)}`:''}`:''}</div>`
      :x.stage==='final'?`<div class="stg"><b>2-bosqich: Final.</b> Faqat saralashdan o'tgan ${N} kishi o'ynaydi.${other?` <a href="#/t/${other.id}">← Saralash jadvali</a>`:''}</div>`:x.practice?`<div class="stg"><b>Mashq turniri.</b> Reytingsiz va sovrinsiz. Diqqat: bu turnirda admin dvijok yordamidan (Stockfish) foydalanishi mumkin.</div>`:'';
    B.innerHTML=`<div class="tc${s==='live'?' live':''}" style="padding:20px"><span class="tag ${s==='live'?'live':s==='soon'?'gold':''}" style="justify-self:start">${s==='live'?'JONLI':s==='soon'?'TEZ ORADA':'TUGADI'}</span><div class="tt" style="font-size:24px">${esc(x.name)}</div>
      ${x.prize?`<div class="prize" style="font-size:20px">🏆 ${esc(x.prize)}</div>`:''}
      ${stageInfo}<div class="mute">${esc(TCS[x.tc].n)} · Arena: g'alaba 2 ochko, durang 1 ochko. Vaqt tugaguncha istalgancha o'ynaysiz.</div>
      ${s!=='done'?`<div class="cd" data-cd="${s==='live'?x.ends_at:x.starts_at}" data-pre="${s==='live'?'Tugashiga: ':'Boshlanishiga: '}"></div>`:''}
      ${x.coins?`<div class="mute">Qo'shimcha: ${x.coins} tanga 1-3 o'rinlarga (50/30/20%)</div>`:''}
      <div class="row">${s==='done'?'':x.stage==='final'&&!mine?`<div class="mute">${x.seeded?"Siz bu finalda emassiz. Kuzatishingiz mumkin.":"Finalchilar saralash tugagach shu yerda chiqadi."}</div>`:(!ME?`<a class="btn gold" href="#/login">Qatnashish uchun kiring</a>`:mine?`${s==='live'?'<button class="btn gold big" id="tPlay">O\'ynash</button>':''}${x.stage==='final'?'':'<button class="btn line" id="tLeave">Chiqish</button>'}`:'<button class="btn gold big" id="tJoin">Qatnashish</button>')}</div>
      ${s==='done'&&x.prize?'<div class="mute">G\'oliblar sovrin uchun admin bilan chatda bog\'lanadi.</div>':''}</div>
      ${x.team?`<h2 class="sec">Klublar jadvali</h2><p class="mute" style="margin-top:-6px">Har klubning eng yaxshi 5 o'yinchisi ochkolari qo'shiladi. Qatnashish uchun klubda bo'lish kerak.</p><div class="card list" id="clubTbl"><p class="mute">Yuklanmoqda</p></div>`:''}
      <h2 class="sec">Jadval</h2><div class="card list">${(pl||[]).length?pl.map((p,i)=>`${x.stage==='qual'&&i===N?'<div class="cutl">Finalga o\'tish chizig\'i</div>':''}<div class="li${x.stage==='qual'&&i<N&&p.games>0?' qin':''}"${ME&&p.uid===ME.id?' style="background:rgba(226,176,74,.08);border-radius:10px"':''}><span class="rkn">${i<3?['🥇','🥈','🥉'][i]:i+1}</span>${avHtml(nm[p.uid],'sm')}<div class="grow">${flag(nm[p.uid]&&nm[p.uid].country)} ${nmHtml(nm[p.uid])}<small>${p.games} o'yin · ${p.wins} g'alaba · ${nm[p.uid]?nm[p.uid].rating:''}</small></div><span class="val">${p.score}</span></div>`).join(''):'<p class="mute">Hali qatnashchi yo\'q.</p>'}</div>`;
    tickCd();
    if(x.team)rpc('club_tour_table',{p_tid:id}).then(ct=>{const e=$('#clubTbl');if(e)e.innerHTML=ct.length?ct.map((c,i)=>`<a class="li" href="#/club/${c.id}" style="text-decoration:none;color:inherit"><span class="rkn">${i<3?['🥇','🥈','🥉'][i]:i+1}</span>${avHtml({avatar:c.emblem},'sm')}<div class="grow"><b>${esc(c.name)}</b> <span class="ctag">${esc(c.tag)}</span><small>${c.players} o'yinchi</small></div><span class="val">${c.score}</span></a>`).join(''):'<p class="mute">Hali klub yo\'q.</p>'}).catch(()=>{});
    const j=$('#tJoin');if(j)j.onclick=async()=>{try{await rpc('tour_join',{p_tid:id});toast("Turnirga qo'shildingiz");draw()}catch(e){toast(errMsg(e))}};
    const l=$('#tLeave');if(l)l.onclick=async()=>{try{await rpc('tour_leave',{p_tid:id});draw()}catch(e){toast(errMsg(e))}};
    const p=$('#tPlay');if(p)p.onclick=async()=>{p.disabled=true;try{const g=await rpc('tour_match',{p_tid:id});go('#/g/'+g.id)}catch(e){toast(errMsg(e));p.disabled=false}};
  };
  await draw();const T=setInterval(()=>{if(!document.hidden)draw()},8000);onLeave(()=>clearInterval(T));
}

/* ---------- do'kon ---------- */
async function loadShop(){
  const B=$('#shopBox');$('#shopCoins').textContent=ME.coins;
  const {data}=await sb.from('shop_items').select('*').order('sort');const it=data||[];
  const own=id=>{const x=it.find(i=>i.id===id);return(x&&x.price===0)||MYITEMS.has(id)};
  const card=x=>{const o=own(x.id),u=(x.kind==='avatar'&&ME.avatar===x.id)||(x.kind==='board'&&ME.board===x.id);
    const pic=x.kind==='avatar'?avHtml({avatar:x.id},'lg'):`<div class="mini tx-${x.id}" style="--blt:${BOARDS[x.id][0]};--bdk:${BOARDS[x.id][1]}">${'<i></i>'.repeat(16)}<span class="mp pw" style="left:6%;top:52%">${GL.n+VS}</span><span class="mp pb" style="left:54%;top:4%">${GL.k+VS}</span></div>`;
    const st=u?'<span class="sst on">'+svg('check')+'Tanlangan</span>':o?'<span class="sst">Sizda bor</span>':`<span class="pr">${svg('coin')}${x.price}</span>`;
    return`<div class="si${o?' own':''}${u?' use':''}${x.kind==='board'?' sb':''}"><div class="sip">${pic}</div><b>${esc(x.name)}</b>${st}${u?'':o?`<button class="btn line sm" data-use="${x.id}" data-k="${x.kind}">Tanlash</button>`:`<button class="btn gold sm" data-buy="${x.id}">Sotib olish</button>`}</div>`};
  const vip=it.find(i=>i.id==='vip');
  B.innerHTML=`${vip?`<div class="vipc"><svg><use href="#i-crown"/></svg><div><h3>VIP nishon</h3><div style="opacity:.85;font-size:14px">Ismingiz yonida tasdiq belgisi va avataringizda oltin hoshiya. Butun umrga.</div></div>${ME.vip?'<span class="tag gold">Sizda bor</span>':`<button class="btn gold" data-buy="vip">${svg('coin').replace('<svg>','<svg style="width:18px;height:18px">')} ${vip.price}</button>`}</div>`:''}
    <h2 class="sec">Avatarlar</h2><div class="sgrid">${it.filter(x=>x.kind==='avatar').map(card).join('')}</div>
    <h2 class="sec">Doskalar</h2><div class="sgrid">${it.filter(x=>x.kind==='board').map(card).join('')}</div>`;
  $$('#shopBox [data-buy]').forEach(b=>b.onclick=()=>{const x=it.find(i=>i.id===b.dataset.buy);confirmBox(x.name,`${x.price} tanga sarflanadi. Sizda ${ME.coins} tanga bor.`,'Sotib olish',async()=>{try{const c=await rpc('buy_item',{p_item:x.id});ME.coins=c;MYITEMS.add(x.id);if(x.id==='vip')ME.vip=true;beep('ok');toast('Xarid qilindi');renderTop();loadShop()}catch(e){toast(errMsg(e))}})});
  $$('#shopBox [data-use]').forEach(b=>b.onclick=async()=>{try{const p=await rpc('update_profile',b.dataset.k==='avatar'?{p_avatar:b.dataset.use}:{p_board:b.dataset.use});Object.assign(ME,p);toast('Saqlandi');loadShop()}catch(e){toast(errMsg(e))}});
}

/* ---------- profil ---------- */
function achievements(p,extra){
  const A=[['🎯',"Birinchi o'yin",'1 ta o\'yin',p.games>=1],['🏁',"Faol o'yinchi",'10 ta o\'yin',p.games>=10],['🛡️','Veteran','100 ta o\'yin',p.games>=100],
    ['⚔️',"Birinchi g'alaba","1 ta g'alaba",p.wins>=1],['🔥','Jangchi',"10 ta g'alaba",p.wins>=10],['🏆',"G'olib","50 ta g'alaba",p.wins>=50],
    ['📈','Ko\'tarilish','1400 reyting',p.rating>=1400],['🥇','Ekspert','1600 reyting',p.rating>=1600],['👑','Usta','2000 reyting',p.rating>=2000],
    ['🧩','Masalachi','10 ta masala',p.puzzles>=10],['🧠','Taktik','50 ta masala',p.puzzles>=50],['🤝',"Do'stona",'1 ta do\'st',extra.friends>=1],
    ['🎪','Turnirchi','Turnirda qatnashish',extra.tours>=1],['💎','VIP','VIP nishon',p.vip]];
  return A;
}
function ratingChart(pts,Wd){
  if(pts.length<2)return'<p class="mute">Grafik uchun kamida 2 ta reytingli o\'yin kerak.</p>';
  const W=Math.max(260,Math.round(Wd||600)),H=170,pad=26,vs=pts.map(x=>x.rating),mn=Math.min(...vs)-15,mx=Math.max(...vs)+15;
  const X=i=>pad+(W-pad*2)*i/(pts.length-1),Y=v=>H-pad-(H-pad*2)*(v-mn)/(mx-mn||1);
  const d=pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.rating).toFixed(1)).join(' ');
  return`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Reyting grafigi"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2b04a" stop-opacity=".35"/><stop offset="1" stop-color="#e2b04a" stop-opacity="0"/></linearGradient></defs>
    ${[mn,(mn+mx)/2,mx].map(v=>`<line x1="${pad}" x2="${W-pad}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".08"/><text x="2" y="${Y(v)+4}" font-size="11" fill="#8f98a8">${Math.round(v)}</text>`).join('')}
    <path d="${d} L${X(pts.length-1)} ${H-pad} L${X(0)} ${H-pad}Z" fill="url(#cg)"/><path d="${d}" fill="none" stroke="#e2b04a" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="${X(pts.length-1)}" cy="${Y(vs[vs.length-1])}" r="4.5" fill="#ffe7a3"/></svg>`;
}
async function loadProfile(name,tab){
  const B=$('#profBox');B.innerHTML='<p class="mute">Yuklanmoqda</p>';
  if(!hasSrv){B.innerHTML='<p class="mute">Server ulanmagan.</p>';return}
  const {data}=await sb.from('profiles').select('*').ilike('username',name.replace(/[%_\\]/g,'\\$&')).limit(1);
  const p=data&&data[0];if(!p){B.innerHTML='<div class="card"><p>Foydalanuvchi topilmadi.</p></div>';return}
  const me=ME&&ME.id===p.id;tab=tab||'stats';
  const [{count},{data:rh},fr,{count:tours}]=await Promise.all([
    sb.from('profiles').select('id',{count:'exact',head:true}).gt('rating',p.rating).eq('banned',false),
    sb.from('rating_history').select('rating,at').eq('uid',p.id).order('at').limit(200),
    ME?sb.from('friendships').select('*').or(`and(requester.eq.${ME.id},addressee.eq.${p.id}),and(requester.eq.${p.id},addressee.eq.${ME.id})`):Promise.resolve({data:[]}),
    sb.from('tournament_players').select('tid',{count:'exact',head:true}).eq('uid',p.id)]);
  let friends=0;if(me){const {count:fc}=await sb.from('friendships').select('requester',{count:'exact',head:true}).eq('status','accepted').or(`requester.eq.${p.id},addressee.eq.${p.id}`);friends=fc||0}
  const rel=(fr.data||[])[0];const tr=tier(p.rating);
  const pts=[{rating:1200}].concat(rh||[]);
  const wr=p.games?Math.round(p.wins/p.games*100):0;
  let act='';
  if(me)act=`<a class="btn line sm" href="#/settings">${svg('gear').replace('<svg>','<svg style="width:18px;height:18px">')} ${t('settings')}</a><a class="btn line sm" href="#/shop">Avatar o'zgartirish</a>`;
  else if(ME){act=(!rel?`<button class="btn gold sm" id="pAdd">Do'st qo'shish</button>`:rel.status==='pending'?(rel.requester===ME.id?'<span class="tag">So\'rov yuborilgan</span>':`<button class="btn gold sm" id="pAcc">So'rovni qabul qilish</button>`):'<span class="tag live">Do\'st</span>')+
    `<a class="btn line sm" href="#/chat/${encodeURIComponent(p.username)}">Xabar</a>`+(rel&&rel.status==='accepted'?`<button class="btn line sm" id="pInv">O'yinga chaqirish</button>`:'')}
  B.innerHTML=`<div class="phead">${avHtml(p,'xl')}<h1>${esc(p.username)}${vb(p)}</h1>
    <div class="mute">${flag(p.country)} ${esc(cname(p.country))} · ${isOn(p)?'<span style="color:var(--good)">onlayn</span>':ago(p.last_seen)}${p.is_admin?' · <span class="tag adm">admin</span>':''}${p.banned?' · <span class="tag ban">bloklangan</span>':''}</div>
    ${p.bio?`<p style="margin:4px 0;max-width:46ch">${esc(p.bio)}</p>`:''}<div id="pClub"></div>
    ${p.ck_games?`<div class="mute" style="font-size:13px">⛀ Shashka reytingi: <b style="color:var(--gold2)">${p.ck_rating}</b> · ${p.ck_games} o'yin · ${p.ck_wins} g'alaba</div>`:''}<div class="stats3"><div><b class="elo">${p.rating}</b><small>ELO · #${(count||0)+1}</small></div><div><b style="color:var(--good)">${p.wins}</b><small>${t('wins')}</small></div><div><b style="color:var(--bad)">${p.losses}</b><small>${t('losses')}</small></div></div>
    <div style="width:100%;max-width:420px;margin-top:6px"><div class="row" style="justify-content:space-between"><small>Daraja: <b style="color:var(--gold2)">${esc(tr.name)}</b></small><small class="mute">${tr.next?tr.need+' ochko → '+esc(tr.next):''}</small></div><div class="bar"><i style="width:${tr.pct}%"></i></div></div>
    <div class="row" style="justify-content:center;margin-top:8px">${act}</div></div>
    <div class="seg" style="margin-top:14px" id="pTabs"><button data-t="stats">${t('stats')}</button><button data-t="ach">${t('achievements')}</button><button data-t="games">${t('games')}</button></div>
    <div id="pTab"></div>`;
  sb.from('club_members').select('role,c:clubs(id,name,tag,emblem)').eq('uid',p.id).maybeSingle().then(({data:cm})=>{const e=$('#pClub');if(e&&cm&&cm.c)e.innerHTML=`<a class="clchip" href="#/club/${cm.c.id}">${avHtml({avatar:cm.c.emblem},'sm')}<b>${esc(cm.c.name)}</b><span class="ctag">${esc(cm.c.tag)}</span>${cm.role==='owner'?'<small>sardor</small>':''}</a>`});
  const draw=async tb=>{
    $$('#pTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tb));const T=$('#pTab');
    if(tb==='stats')T.innerHTML=`<div class="card"><h3>Reyting tarixi</h3>${ratingChart(pts,T.clientWidth-34)}</div><div class="kpis" style="margin-top:12px">
      <div class="kpi"><b>${p.games}</b><small>Jami o'yin</small></div><div class="kpi"><b>${wr}%</b><small>G'alaba ulushi</small></div><div class="kpi"><b>${p.draws}</b><small>${t('draws')}</small></div>
      <div class="kpi"><b>${p.puzzles}</b><small>Yechilgan masala</small></div><div class="kpi g"><b>${Math.max(...pts.map(x=>x.rating))}</b><small>Eng yuqori reyting</small></div><div class="kpi"><b style="font-size:18px">${new Date(p.created_at).toLocaleDateString()}</b><small>Ro'yxatdan o'tgan</small></div></div>`;
    else if(tb==='ach'){const A=achievements(p,{friends,tours:tours||0});T.innerHTML=`<p class="mute">${A.filter(a=>a[3]).length} / ${A.length} ochilgan</p><div class="ach">${A.map(a=>`<div class="ac${a[3]?' got':''}"><span class="e">${a[0]}</span><div><b>${esc(a[1])}</b><small>${esc(a[2])}</small></div></div>`).join('')}</div>`}
    else{T.innerHTML='<p class="mute">Yuklanmoqda</p>';
      const {data:gs}=await sb.from('games').select('id,white,black,result,reason,rated,tc,updated_at,wdelta,bdelta').or(`white.eq.${p.id},black.eq.${p.id}`).eq('status','finished').order('updated_at',{ascending:false}).limit(40);
      const nm=await names((gs||[]).flatMap(g=>[g.white,g.black]));
      T.innerHTML=(gs||[]).length?`<div class="card list">${gs.map(g=>{const w=g.white===p.id,o=nm[w?g.black:g.white],r=g.result,res=r==='1/2-1/2'?'d':((r==='1-0')===w?'w':'l'),d=g.wdelta==null?null:(w?g.wdelta:g.bdelta);
        return`<a class="li" href="#/g/${g.id}" style="text-decoration:none;color:inherit"><span class="tag ${res==='w'?'w':res==='l'?'l':''}">${res==='w'?"G'alaba":res==='d'?'Durang':"Mag'lubiyat"}</span><div class="grow">${avHtml(o,'sm')} <b>${esc(o?o.username:'?')}</b><small>${esc(TCS[g.tc].n)} · ${esc(REASON[g.reason]||'')} · ${ago(g.updated_at)}</small></div>${d==null?'':`<span class="delta ${d>=0?'up':'down'} val">${d>=0?'+':''}${d}</span>`}</a>`}).join('')}</div>`:'<p class="mute">Hali tugagan o\'yin yo\'q.</p>'}
  };
  $$('#pTabs button').forEach(b=>b.onclick=()=>draw(b.dataset.t));draw(tab);
  const a=$('#pAdd');if(a)a.onclick=async()=>{try{const r=await rpc('friend_request',{p_username:p.username});toast(r==='accepted'?"Endi do'stsiz":"So'rov yuborildi");loadProfile(name)}catch(e){toast(errMsg(e))}};
  const c=$('#pAcc');if(c)c.onclick=async()=>{try{await rpc('friend_respond',{p_uid:p.id,p_accept:true});toast("Endi do'stsiz");loadProfile(name)}catch(e){toast(errMsg(e))}};
  const iv=$('#pInv');if(iv)iv.onclick=()=>inviteToGame(p);
}
function inviteToGame(p){
  modal(`<h3>${esc(p.username)} ni o'yinga chaqirish</h3><div class="lab">Vaqt nazorati</div><div class="chips" id="ivTc"></div><div class="stack"><button class="btn gold" id="ivGo">Chaqiruv yuborish</button><button class="btn line" data-close>Bekor qilish</button></div>`,b=>{
    let tc=2;const dr=()=>chips(b.querySelector('#ivTc'),TCS.map((x,i)=>[i,x.n]),tc,v=>{tc=v;dr()});dr();
    b.querySelector('#ivGo').onclick=async()=>{try{const g=await rpc('create_game',{p_tc:tc,p_rated:false,p_color:'r'});await rpc('send_message',{p_to:p.id,p_body:'§g:'+g.id});$('#modal').hidden=true;go('#/g/'+g.id)}catch(e){toast(errMsg(e))}};
  });
}

/* ---------- do'stlar ---------- */
$('#addFriend').onsubmit=async e=>{e.preventDefault();const n=$('#afName').value.trim();if(!n)return;try{const r=await rpc('friend_request',{p_username:n});toast(r==='accepted'?"Endi do'stsiz":r==='exists'?"So'rov allaqachon yuborilgan":"So'rov yuborildi");$('#afName').value='';loadFriends()}catch(x){toast(errMsg(x))}};
async function loadFriends(){
  const B=$('#frBox');
  const [{data:fr},{data:ms}]=await Promise.all([sb.from('friendships').select('*').or(`requester.eq.${ME.id},addressee.eq.${ME.id}`),
    sb.from('messages').select('id,sender,recipient,body,read,created_at').or(`sender.eq.${ME.id},recipient.eq.${ME.id}`).order('created_at',{ascending:false}).limit(300)]);
  const other=f=>f.requester===ME.id?f.addressee:f.requester;
  const conv={};(ms||[]).forEach(m=>{const o=m.sender===ME.id?m.recipient:m.sender;if(!conv[o])conv[o]={last:m,unread:0};if(m.recipient===ME.id&&!m.read)conv[o].unread++});
  const nm=await names([...(fr||[]).map(other),...Object.keys(conv)]);
  const inc=(fr||[]).filter(f=>f.status==='pending'&&f.addressee===ME.id),out=(fr||[]).filter(f=>f.status==='pending'&&f.requester===ME.id);
  const acc=(fr||[]).filter(f=>f.status==='accepted').map(other).map(id=>nm[id]).filter(Boolean).sort((a,b)=>isOn(b)-isOn(a)||b.rating-a.rating);
  const prev=b=>b.startsWith('§g:')?"♞ O'yinga chaqiruv":b;
  let h='';
  if(inc.length)h+=`<h2 class="sec">Do'stlik so'rovlari</h2><div class="card list">${inc.map(f=>{const p=nm[f.requester];return`<div class="li">${avHtml(p,'sm')}<div class="grow">${nmHtml(p)}<small>${p?p.rating:''}</small></div><button class="btn gold sm" data-ok="${f.requester}">Qabul</button><button class="btn line sm" data-no="${f.requester}">Rad</button></div>`}).join('')}</div>`;
  const cv=Object.entries(conv).filter(([id])=>nm[id]);
  if(cv.length)h+=`<h2 class="sec">Suhbatlar</h2><div class="card list">${cv.slice(0,20).map(([id,c])=>{const p=nm[id];return`<a class="li" href="#/chat/${encodeURIComponent(p.username)}" style="text-decoration:none;color:inherit">${avHtml(p,'sm')}<div class="grow"><b>${esc(p.username)}</b>${vb(p)}<small>${c.last.sender===ME.id?'Siz: ':''}${esc(prev(c.last.body).slice(0,60))}</small></div>${c.unread?`<span class="badge" style="position:static">${c.unread}</span>`:`<small class="mute">${ago(c.last.created_at)}</small>`}</a>`}).join('')}</div>`;
  h+=`<h2 class="sec">Do'stlarim (${acc.length})</h2><div class="card list">${acc.length?acc.map(p=>`<div class="li">${avHtml(p,'sm')}<div class="grow">${flag(p.country)} ${nmHtml(p)}<small>${p.rating} · ${isOn(p)?'onlayn':ago(p.last_seen)}</small></div><a class="ib" href="#/chat/${encodeURIComponent(p.username)}" aria-label="Xabar">${svg('chat')}</a><button class="ib" data-inv="${p.id}" aria-label="O'yinga chaqirish">${svg('bolt')}</button></div>`).join(''):'<p class="mute">Hali do\'st yo\'q. Yuqoridan foydalanuvchi nomini yozib qo\'shing yoki reytingdan kimnidir toping.</p>'}</div>`;
  if(out.length)h+=`<h2 class="sec">Yuborilgan so'rovlar</h2><div class="card list">${out.map(f=>{const p=nm[f.addressee];return`<div class="li">${avHtml(p,'sm')}<div class="grow">${nmHtml(p)}<small>Javob kutilmoqda</small></div><button class="btn line sm" data-rm="${f.addressee}">Bekor qilish</button></div>`}).join('')}</div>`;
  B.innerHTML=h;
  $$('#frBox [data-ok]').forEach(b=>b.onclick=async()=>{await rpc('friend_respond',{p_uid:b.dataset.ok,p_accept:true}).catch(e=>toast(errMsg(e)));heartbeat();loadFriends()});
  $$('#frBox [data-no]').forEach(b=>b.onclick=async()=>{await rpc('friend_respond',{p_uid:b.dataset.no,p_accept:false}).catch(e=>toast(errMsg(e)));heartbeat();loadFriends()});
  $$('#frBox [data-rm]').forEach(b=>b.onclick=async()=>{await rpc('friend_remove',{p_uid:b.dataset.rm}).catch(e=>toast(errMsg(e)));loadFriends()});
  $$('#frBox [data-inv]').forEach(b=>b.onclick=()=>inviteToGame(nm[b.dataset.inv]));
}

/* ---------- chat ---------- */
async function openChat(name){
  const H=$('#chHead'),Bd=$('#chBody');Bd.innerHTML='';
  const {data}=await sb.from('profiles').select(PCOLS).ilike('username',name.replace(/[%_\\]/g,'\\$&')).limit(1);
  const p=data&&data[0];if(!p){H.innerHTML='Foydalanuvchi topilmadi';return}
  H.innerHTML=`${avHtml(p,'sm')}<div class="grow" style="flex:1">${nmHtml(p)}<div class="mute" style="font-size:12px">${isOn(p)?'onlayn':ago(p.last_seen)}</div></div><button class="ib" id="chInv" aria-label="O'yinga chaqirish">${svg('bolt')}</button>`;
  $('#chInv').onclick=()=>inviteToGame(p);
  let last=0;const seen=new Set();
  const add=ms=>{let n=false;ms.forEach(m=>{if(seen.has(m.id))return;seen.add(m.id);n=true;const mine=m.sender===ME.id,inv=m.body.startsWith('§g:');
    const d=document.createElement('div');d.className='msg'+(mine?' me':'')+(inv?' inv':'');
    if(inv){const gid=m.body.slice(3).replace(/[^0-9a-f-]/gi,'');d.innerHTML=`<b>♞ O'yinga chaqiruv</b><br><a class="btn gold sm" style="margin-top:6px" href="#/g/${gid}">${mine?"O'yinni ochish":'Qabul qilish'}</a><small>${new Date(m.created_at).toLocaleTimeString().slice(0,5)}</small>`}
    else d.innerHTML=`${esc(m.body)}<small>${new Date(m.created_at).toLocaleTimeString().slice(0,5)}</small>`;
    Bd.append(d);if(m.id>last)last=m.id});if(n){Bd.scrollTop=Bd.scrollHeight;rpc('mark_read',{p_from:p.id}).then(heartbeat).catch(()=>{})}};
  const load=async()=>{const {data:ms}=await sb.from('messages').select('*').or(`and(sender.eq.${ME.id},recipient.eq.${p.id}),and(sender.eq.${p.id},recipient.eq.${ME.id})`).gt('id',last).order('id').limit(200);if(curView==='chat'&&ms&&ms.length){const nw=ms.some(m=>m.sender===p.id&&!seen.has(m.id));add(ms);if(nw&&last)beep('ok')}};
  await load();
  if(!seen.size)Bd.innerHTML=`<p class="mute" style="text-align:center">${p.is_admin?'Admin bilan yozishishingiz mumkin.':"Suhbatni boshlang. Faqat do'stlar bir-biriga yoza oladi."}</p>`;
  const T=setInterval(()=>{if(!document.hidden)load()},3000);let ch=null;
  try{ch=sb.channel('chat-'+ME.id+'-'+p.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'recipient=eq.'+ME.id},()=>load()).subscribe()}catch(e){}
  onLeave(()=>{clearInterval(T);if(ch)try{sb.removeChannel(ch)}catch(e){}});
  $('#chForm').onsubmit=async e=>{e.preventDefault();const i=$('#chInp'),v=i.value.trim();if(!v)return;i.value='';
    try{const m=await rpc('send_message',{p_to:p.id,p_body:v});if(Bd.querySelector('p.mute'))Bd.innerHTML='';add([m])}catch(x){toast(errMsg(x));i.value=v}};
  setTimeout(()=>$('#chInp').focus(),50);
}

/* ---------- masalalar ---------- */
const pzDone=()=>new Set(LS.get('pz',[]));
function dayKey(){const d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')}
function dailyPuzzle(){if(!PZ.length)return null;const n=Math.floor(Date.now()/86400000);const pool=PZ.filter(p=>p.lv>=2);const b=pool[n%pool.length];return Object.assign({},b,{id:'daily-'+dayKey(),base:b.id,title:b.title})}
function findPz(id){if(id.startsWith('daily-')){const d=dailyPuzzle();return d&&d.id===id?d:null}return PZ.find(p=>p.id===id)||null}
function miniBoard(fen){const g=new Chess(fen);let h='';const b=g.board();const fl=g.turn()==='b';for(let r=0;r<8;r++)for(let f=0;f<8;f++){const R=fl?7-r:r,F=fl?7-f:f,p=b[R][F];h+=`<span style="background:${(R+F)%2?'var(--dk)':'var(--lt)'}">${p?`<i class="pimg" style="background-image:url(pieces/${p.color}${p.type.toUpperCase()}.svg)"></i>`:''}</span>`}return h}
let pzCat='daily';
async function loadPuzzles(q){
  if(q)pzCat=q;
  const cats=[['daily',t('daily')],['1',t('easy')],['2',t('medium')],['3',t('hard')]];
  $('#pzSeg').innerHTML=cats.map(c=>`<button data-c="${c[0]}" class="${pzCat===c[0]?'on':''}">${esc(c[1])}</button>`).join('');
  $$('#pzSeg button').forEach(b=>b.onclick=()=>{pzCat=b.dataset.c;loadPuzzles()});
  let done=pzDone();
  if(ME){try{const {data}=await sb.from('puzzle_solves').select('pid').eq('uid',ME.id);(data||[]).forEach(x=>done.add(x.pid))}catch(e){}}
  const B=$('#pzBox');const bv=ME?BOARDS[ME.board]||BOARDS.classic:BOARDS.classic;
  {let rb=$('#rushBan');if(!rb){rb=document.createElement('a');rb.id='rushBan';rb.className='rushban';rb.href='#/rush';$('#pzSeg').before(rb)}
   rb.innerHTML=`<span class="rbi">⚡</span><div class="grow"><b>Masala yugurish</b><small>3 daqiqa, 3 ta xato. Iloji boricha ko'p yeching!</small><small id="rushMe"></small></div><span class="btn gold sm">Boshlash</span>`;
   let lb=$('#lesBan');if(!lb){lb=document.createElement('a');lb.id='lesBan';lb.className='rushban lesban';lb.href='#/learn';rb.after(lb)}
   lb.innerHTML=`<span class="rbi">🎓</span><div class="grow"><b>Shaxmat darslari</b><small>${LES.length} ta dars o'zbek tilida: noldan ustagacha</small></div><span class="btn gold sm">Ochish</span>`;
   if(ME)rpc('rush_best').then(v=>{const e=$('#rushMe');if(e&&v)e.textContent='Rekordingiz: '+v}).catch(()=>{})}B.style.setProperty('--lt',bv[0]);B.style.setProperty('--dk',bv[1]);
  if(pzCat==='daily'){const d=dailyPuzzle();if(!d){B.innerHTML='';return}const ok=done.has(d.id);
    B.innerHTML=`<a class="daily" href="#/pz/${d.id}"><div class="mini8">${miniBoard(d.fen)}</div><div><div class="tag gold">${new Date().toLocaleDateString()}</div><h2 style="font:700 22px Cinzel,serif;margin:8px 0 4px">Kunlik masala</h2><p class="mute" style="margin:0">${new Chess(d.fen).turn()==='w'?'Oq':'Qora'} yuradi. ${esc(d.title)}.</p><p style="margin:8px 0 0;font-weight:700;color:var(--gold2)">${ok?'✓ '+t('solved'):'+20 bonus tanga'}</p></div></a>
      <p class="mute">Har kuni yangi masala. Qolganlarini darajalar bo'yicha yeching: ${PZ.length} ta masala, ${[...done].filter(x=>!x.startsWith('daily')).length} tasi yechilgan.</p>`;return}
  const list=PZ.filter(p=>String(p.lv)===pzCat);
  B.innerHTML=`<p class="mute">${list.filter(p=>done.has(p.id)).length} / ${list.length} yechilgan · har biri +${pzCat==='3'?15:pzCat==='2'?10:5} tanga</p><div class="pzl">${list.map((p,i)=>`<a class="pzi${done.has(p.id)?' done':''}" href="#/pz/${p.id}"><div class="mini8">${miniBoard(p.fen)}</div><div class="row" style="justify-content:space-between"><b>#${i+1}</b><small class="mute">${done.has(p.id)?'✓':new Chess(p.fen).turn()==='w'?'Oq yuradi':'Qora yuradi'}</small></div></a>`).join('')}</div>`;
}

/* ---------- sozlamalar ---------- */
function loadSettings(){
  const B=$('#setBox');
  const boards=Object.keys(BOARDS).filter(b=>!ME||['classic','wood'].includes(b)||MYITEMS.has(b));
  B.innerHTML=`
    <div class="sr"><span>${t('language')}</span><select id="sLang"><option value="uz">O'zbekcha</option><option value="ru">Русский</option><option value="en">English</option></select></div>
    <div class="sr"><span>${t('theme')}</span><div class="seg" style="margin:0;width:auto"><button data-th="0" class="${SET.light?'':'on'}">${t('dark')}</button><button data-th="1" class="${SET.light?'on':''}">${t('light')}</button></div></div>
    <div class="sr"><span>${t('sound')}</span><button class="sw${SET.sound?' on':''}" id="sSound" aria-label="${t('sound')}"></button></div>
    <div class="sr"><span>Qishki bezak ❄</span><button class="sw${winterOn()?' on':''}" id="sWin" aria-label="Qishki bezak"></button></div>
    <div class="sr"><span>${t('notif')}</span><button class="sw${SET.notif?' on':''}" id="sNotif" aria-label="${t('notif')}"></button></div>
    ${ME?`<div class="sr"><span>${t('board')}</span><select id="sBoard">${boards.map(b=>`<option value="${b}"${ME.board===b?' selected':''}>${b}</option>`).join('')}</select></div>
    <div class="sr"><span>${t('country')}</span><select id="sCountry">${COUNTRIES.map(c=>`<option value="${c[0]}"${ME.country===c[0]?' selected':''}>${flag(c[0])} ${esc(c[1])}</option>`).join('')}</select></div>
    <div class="sr" style="display:grid"><span>${t('bio')}</span><textarea id="sBio" maxlength="160">${esc(ME.bio||'')}</textarea><button class="btn gold sm" id="sSave" style="justify-self:start">${t('save')}</button></div>`:''}
    <div class="sr"><span>${t('install')}</span><button class="btn line sm" id="sInst">${t('install')}</button></div>
    <div class="sr" style="display:grid"><b>${t('privacy')}</b><span class="mute">${t('privacyTxt')}</span></div>
    ${ME&&ME.is_admin?'<div class="sr"><span>Klassik versiya (Claude bilan, akam bilan)</span><a class="btn line sm" href="klassik.html">Ochish</a></div>':''}
    ${ME&&hasSrv?`<div class="sr" style="display:grid;gap:8px"><b>Kirish usullari</b><span class="mute" id="sMeth">…</span><div class="row" style="flex-wrap:wrap">${pkOK()?`<button class="btn line sm" id="sPk">Face ID qo'shish</button>`:''}${cfg.googleClientId?`<button class="btn line sm" id="sG">Google'ni ulash</button>`:''}<button class="btn line sm" id="sPw">Parolni o'zgartirish</button></div></div><div class="sr" style="display:grid;gap:4px"><b>✈️ Telegram bildirishnomalari</b><div id="tgBox"><span class="mute">…</span></div></div><div class="sr" style="display:grid;gap:4px"><b>📱 Telefon bildirishnomalari</b><div id="pushBox"><span class="mute">…</span></div></div>`:''}
    ${ME?`<div class="sr"><span>${esc(ME.username)}</span><button class="btn red sm" id="sOut">${t('logout')}</button></div>`:''}<p class="mute" style="font-size:12px;text-align:center;margin:6px 0">Versiya 41</p><p class="mute" style="font-size:11px;margin:10px 0 0">Avatar ikonkalari: <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a> (Lorc, Delapouite, Skoll), CC BY 3.0.</p>`;
  $('#sLang').value=SET.lang;$('#sLang').onchange=e=>{SET.lang=e.target.value;saveSet();applyI18n();renderTop();loadSettings()};
  $$('[data-th]').forEach(b=>b.onclick=()=>{SET.light=b.dataset.th==='1';saveSet();applyTheme();loadSettings()});
  $('#sSound').onclick=()=>{SET.sound=!SET.sound;saveSet();beep('ok');loadSettings()};
  $('#sWin').onclick=()=>{SET.winter=!winterOn();saveSet();applyWinter();loadSettings()};
  $('#sNotif').onclick=async()=>{if(!SET.notif&&'Notification' in window){const r=await Notification.requestPermission();if(r!=='granted'){toast('Brauzer ruxsat bermadi');return}}SET.notif=!SET.notif;saveSet();loadSettings()};
  $('#sInst').onclick=async()=>{if(installEv){installEv.prompt();await installEv.userChoice;installEv=null}else installHelp()};
  if(ME){
    $('#sBoard').onchange=async e=>{try{Object.assign(ME,await rpc('update_profile',{p_board:e.target.value}));toast('Saqlandi')}catch(x){toast(errMsg(x))}};
    $('#sCountry').onchange=async e=>{try{Object.assign(ME,await rpc('update_profile',{p_country:e.target.value}));toast('Saqlandi')}catch(x){toast(errMsg(x))}};
    $('#sSave').onclick=async()=>{try{Object.assign(ME,await rpc('update_profile',{p_bio:$('#sBio').value}));toast('Saqlandi')}catch(x){toast(errMsg(x))}};
    if($('#sPw'))$('#sPw').onclick=()=>pwModal(false);
    tgBox();pushBox();
    if($('#sMeth'))authApi('/methods').then(m=>{const e=$('#sMeth');if(e)e.textContent=[m.password?'Parol':'',m.passkeys?`Face ID (${m.passkeys})`:'',...m.google.map(g=>'Google: '+g)].filter(Boolean).join(' · ')}).catch(()=>{});
    if($('#sPk'))$('#sPk').onclick=addPasskey;if($('#sG'))$('#sG').onclick=linkGoogle;
    $('#sOut').onclick=async()=>{await sb.auth.signOut();ME=null;MYITEMS=new Set();renderTop();go('#/')};
  }
}

/* ---------- o'yin ekrani ---------- */
let GS=null,pollT=null,tickT=null,chan=null;
const opp=c=>c==='w'?'b':'w';
function newGS(kind){return{kind,id:null,g:null,chess:new Chess(),me:null,flip:false,sel:null,view:null,arrows:[],hl:[],nm:{},sending:false,busy:false,over:false,anchor:null,claimT:0,showEnd:false,verified:null,lvl:1,hint:'',rs:null,ana:null}}
function stopGame(){['gcCard','voteCard','adBar','watchCard'].forEach(x=>{const e=$('#'+x);if(e)e.hidden=true});clearInterval(pollT);clearInterval(tickT);pollT=tickT=null;if(chan&&sb){try{sb.removeChannel(chan)}catch(e){}}chan=null;GS=null;$('#endOv').hidden=true;$('#promoOv').hidden=true;$('#anaCard').hidden=true;$('#anaBox').innerHTML=''}
function setupBoard(){boardVars($('#bx'),ME?ME.board:'classic')}
async function syncSkew(){try{const t0=Date.now();const ms=await rpc('now_ms');skew=Number(ms)-(t0+Date.now())/2}catch(e){}}
/* ---------- o'yin chati, ovoz berish, reklama ---------- */
let ADS=null,adI=0;
async function loadAds(){if(ADS||!hasSrv)return ADS||[];try{const {data}=await sb.from('app_settings').select('value').eq('key','ads').maybeSingle();ADS=JSON.parse((data&&data.value)||'[]')}catch(e){ADS=[]}return ADS}
function adHtml(a){const t=esc(a.t||'');return a.u?`<a href="${esc(a.u)}" target="_blank" rel="noopener sponsored">${t}</a>`:`<span>${t}</span>`}
async function startAds(){
  const bar=$('#adBar');if(!bar)return;const ads=await loadAds();if(!ads.length||curView!=='game'){bar.hidden=true;return}
  const showAd=()=>{const a=ads[adI++%ads.length];bar.classList.remove('in');setTimeout(()=>{bar.innerHTML=`<small>Reklama</small>${adHtml(a)}`;bar.classList.add('in')},150)};
  bar.hidden=false;showAd();if(ads.length>1){const T=setInterval(()=>{if(!document.hidden)showAd()},7000);onLeave(()=>clearInterval(T))}
}
let GC={gid:null,ch:'p',last:0,msgs:[],votes:null};
function gcInit(id){
  GC={gid:id,ch:'p',last:0,msgs:[],votes:null};$('#gcList').innerHTML='';
  const tick=()=>{if(!document.hidden&&GS&&GS.id===id)gcPoll()};const T=setInterval(tick,3000);onLeave(()=>{clearInterval(T);GC.gid=null});
  $$('#gcTabs button').forEach(b=>b.onclick=()=>{GC.ch=b.dataset.c;gcRender()});
  $('#gcF').onsubmit=async e=>{e.preventDefault();const inp=$('#gcIn'),v=inp.value.trim();if(!v)return;if(needLogin())return;
    try{await rpc('game_say',{p_gid:id,p_ch:GC.ch,p_body:v});inp.value='';gcPoll()}catch(x){toast(errMsg(x))}};
  $$('#voteCard [data-v]').forEach(b=>b.onclick=async()=>{if(needLogin())return;try{GC.votes=await rpc('game_vote',{p_gid:id,p_side:b.dataset.v});beep('ok');gcRender()}catch(x){toast(errMsg(x))}});
  gcPoll();
}
async function gcPoll(){
  const id=GC.gid;if(!id||!hasSrv)return;
  try{
    const [{data},v]=await Promise.all([sb.from('game_chat').select('*').eq('gid',id).gt('id',GC.last).order('id').limit(100),rpc('game_vote_count',{p_gid:id}).catch(()=>null)]);
    if(GC.gid!==id)return;
    if(data&&data.length){const need=data.map(m=>m.uid).filter(u=>!GS.nm[u]);if(need.length)Object.assign(GS.nm,await names([...new Set(need)]));
      const fresh=data.filter(m=>!GC.msgs.some(x=>x.id===m.id));GC.msgs.push(...fresh);GC.last=Math.max(GC.last,...data.map(m=>m.id));
      if(fresh.some(m=>!ME||m.uid!==ME.id))beep('move')}
    if(v)GC.votes=v;gcRender();
  }catch(e){}
}
function gcRender(){
  const g=GS&&GS.g;const card=$('#gcCard'),vc=$('#voteCard');if(!card||!g)return;
  const show=hasSrv&&g.status!=='waiting';card.hidden=!show;vc.hidden=!show||!(g.status==='active'||(GC.votes&&(GC.votes.w+GC.votes.b)>0));if(!show)return;
  const player=!!GS.me,active=g.status==='active';
  if(!player&&GC.ch==='p')GC.ch='w';
  const tb=$$('#gcTabs button');tb.forEach(b=>{b.classList.toggle('on',b.dataset.c===GC.ch);if(b.dataset.c==='p')b.hidden=!player});
  const cnt=c=>GC.msgs.filter(m=>m.ch===c).length;tb[0].innerHTML=`${svg('lock')}Raqib bilan${cnt('p')?' <em>'+cnt('p')+'</em>':''}`;tb[1].innerHTML=`${svg('eye')}Tomoshabinlar${cnt('w')?' <em>'+cnt('w')+'</em>':''}`;
  const L=$('#gcList'),atBottom=L.scrollHeight-L.scrollTop-L.clientHeight<40;
  const ms=GC.msgs.filter(m=>m.ch===GC.ch);
  L.innerHTML=ms.length?ms.map(m=>{const n=GS.nm[m.uid],side=m.uid===g.white?'w':m.uid===g.black?'b':'',mine=ME&&m.uid===ME.id,tm=new Date(m.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});return`<div class="gm${mine?' me':''}">${mine?'':`<b>${side?`<i class="sd ${side}"></i>`:''}${esc(n?n.username:'?')}${side?' <span class="pl">o\'yinchi</span>':''}</b>`}<span class="tx">${esc(m.body)}</span><time>${tm}</time></div>`}).join(''):`<div class="gce">${svg(GC.ch==='p'?'lock':'chat')}<span>${GC.ch==='p'?"Bu chatni faqat siz va raqibingiz ko'rasiz.":"Tomoshabinlar chati. Hamma ko'radi va yoza oladi."}</span></div>`;
  if(atBottom)L.scrollTop=L.scrollHeight;
  const canWrite=ME&&(GC.ch==='p'?player:true);
  $('#gcF').hidden=!canWrite;
  $('#gcNote').textContent=!ME?"Yozish uchun kiring.":GC.ch==='p'?"Tomoshabinlar bu chatni ko'rmaydi.":player?"Bu yerda yozganingizni tomoshabinlar ko'radi.":'';
  vcUI();
  // ovozlar
  const v=GC.votes||{w:0,b:0,mine:null},tot=v.w+v.b,pw=tot?Math.round(v.w*100/tot):50;
  const nw=GS.nm[g.white],nb=GS.nm[g.black];
  $('#vW').style.width=pw+'%';$('#vTxt').textContent=tot?`${pw}% – ${100-pw}% · ${tot} ovoz`:"Hali ovoz yo'q";
  const canVote=active&&!player;
  $$('#voteCard [data-v]').forEach(b=>{const s=b.dataset.v,nm=s==='w'?nw:nb;b.innerHTML=`<i class="sd ${s}"></i>${esc(nm?nm.username:(s==='w'?'Oq':'Qora'))}`;b.disabled=!canVote;b.classList.toggle('gold',v.mine===s);b.classList.toggle('line',v.mine!==s)});
  $('#vNote').textContent=player&&active?"Tomoshabinlar kim yutishini taxmin qilmoqda.":!active?"O'yin tugadi.":v.mine?"Ovozingizni o'zgartirishingiz mumkin.":'Kim yutadi deb o\'ylaysiz?';
}
/* ---------- ovozli chat: faqat ikki o'yinchi o'rtasida (WebRTC, tomoshabinlar eshitmaydi) ---------- */
let VC=null,ICE=null;
function vcInit(id){vcHang(false);VC={gid:id,state:'idle',last:0,first:true,muted:false,q:[],pc:null,stream:null};
  const T=setInterval(()=>{if(VC&&VC.gid===id&&!document.hidden)vcPoll()},1200);onLeave(()=>{clearInterval(T);vcHang(true);VC=null});vcUI()}
const vcOk=()=>!!(VC&&GS&&GS.id===VC.gid&&GS.me&&GS.g&&GS.g.status==='active'&&hasSrv&&ME);
async function vcIce(){if(ICE)return ICE;let s=[];try{s=(await authApi('/turn')).iceServers||[]}catch(e){}ICE=[...s,{urls:'stun:stun.l.google.com:19302'}];return ICE}
async function vcSend(kind,data){try{await rpc('rtc_send',{p_gid:VC.gid,p_kind:kind,p_data:data?JSON.stringify(data):''})}catch(e){if(kind!=='ice')toast(errMsg(e))}}
async function vcMic(){try{return await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})}catch(e){toast("Mikrofonga ruxsat berilmadi");return null}}
async function vcPC(){const v=VC;const pc=new RTCPeerConnection({iceServers:await vcIce()});
  pc.onicecandidate=e=>{if(e.candidate&&VC===v)vcSend('ice',e.candidate.toJSON())};
  pc.ontrack=e=>{const a=$('#vcAudio');a.srcObject=e.streams[0];a.play().catch(()=>{})};
  pc.onconnectionstatechange=()=>{if(VC!==v)return;const st=pc.connectionState;if(st==='connected'){v.state='on';beep('ok');vcUI()}else if(st==='failed'){toast("Ovozli ulanish bo'lmadi");vcHang(true)}};
  return pc}
async function vcCall(){if(!vcOk())return;const v=VC;const st=await vcMic();if(!st||VC!==v)return;v.stream=st;v.pc=await vcPC();st.getTracks().forEach(t=>v.pc.addTrack(t,st));
  const of=await v.pc.createOffer();await v.pc.setLocalDescription(of);v.state='calling';vcUI();await vcSend('offer',{type:of.type,sdp:of.sdp});
  setTimeout(()=>{if(VC===v&&v.state==='calling'){toast('Raqib javob bermadi');vcHang(true)}},45000)}
async function vcAccept(){if(!vcOk()||!VC.offer)return;const v=VC;const st=await vcMic();if(!st||VC!==v)return;v.stream=st;v.pc=await vcPC();
  await v.pc.setRemoteDescription(v.offer);st.getTracks().forEach(t=>v.pc.addTrack(t,st));const an=await v.pc.createAnswer();await v.pc.setLocalDescription(an);
  v.state='connecting';v.offer=null;vcUI();await vcSend('answer',{type:an.type,sdp:an.sdp});for(const c of v.q.splice(0))v.pc.addIceCandidate(c).catch(()=>{})}
function vcHang(send){const v=VC;if(!v)return;if(send&&v.state!=='idle'&&v.state!=='incoming'&&GS&&GS.g&&GS.g.status==='active')vcSend('bye');
  try{v.pc&&v.pc.close()}catch(e){}if(v.stream)v.stream.getTracks().forEach(t=>t.stop());v.pc=null;v.stream=null;v.state='idle';v.offer=null;v.q=[];v.muted=false;const a=$('#vcAudio');if(a)a.srcObject=null;vcUI()}
async function vcPoll(){const v=VC;if(!vcOk()){if(v&&v.state!=='idle')vcHang(false);return}
  const {data}=await sb.from('game_rtc').select('*').eq('gid',v.gid).gt('id',v.last).order('id').limit(100);if(VC!==v||!data||!data.length){v.first=false;return}
  v.last=data[data.length-1].id;const old=v.first?Date.now()-60000:0;v.first=false;
  for(const m of data){if(Date.parse(m.at)<old)continue;let d=null;try{d=m.data?JSON.parse(m.data):null}catch(e){}
    if(m.kind==='offer'){if(v.state==='idle'||v.state==='incoming'){v.offer=d;v.state='incoming';beep('chk');vcUI()}
      else if(v.state==='calling'&&ME.id>m.from_uid){vcHang(false);VC.offer=d;VC.state='incoming';await vcAccept()}}
    else if(m.kind==='answer'&&v.pc&&v.state==='calling'){await v.pc.setRemoteDescription(d).catch(()=>{});v.state='connecting';vcUI();for(const c of v.q.splice(0))v.pc.addIceCandidate(c).catch(()=>{})}
    else if(m.kind==='ice'){if(v.pc&&v.pc.remoteDescription)v.pc.addIceCandidate(d).catch(()=>{});else v.q.push(d)}
    else if(m.kind==='bye'){if(v.state!=='idle'){toast('Raqib ovozli chatni yakunladi');vcHang(false)}}}}
function vcUI(){const bar=$('#vcBar');if(!bar)return;const on=vcOk();bar.hidden=!on;if(!on){if(VC&&VC.state!=='idle')vcHang(false);return}
  const st=VC.state,txt={idle:"Raqib bilan ovozli gaplashing. Tomoshabinlar eshitmaydi.",calling:'Raqibga qo\'ng\'iroq qilinmoqda...',incoming:'Raqib ovozli chatga chaqirmoqda',connecting:'Ulanmoqda...',on:VC.muted?'Mikrofon o\'chiq':'Ovozli chat yoqilgan'}[st];
  bar.className='vcbar '+st;
  bar.innerHTML=`<span class="vci">${svg(st==='on'&&!VC.muted?'mic':'mic')}</span><span class="vct">${txt}</span><span class="row" style="gap:6px;flex-wrap:nowrap">${
    st==='idle'?`<button class="btn gold sm" id="vcGo">${svg('mic')}Gaplashish</button>`:
    st==='incoming'?`<button class="btn gold sm" id="vcYes">Qo'shilish</button><button class="btn line sm" id="vcNo">Rad etish</button>`:
    `${st==='on'?`<button class="btn line sm" id="vcMute">${VC.muted?'Yoqish':'Ovozsiz'}</button>`:''}<button class="btn red sm" id="vcEnd">Tugatish</button>`}</span>`;
  const B=(id,f)=>{const e=$('#'+id);if(e)e.onclick=f};
  B('vcGo',vcCall);B('vcYes',vcAccept);B('vcNo',()=>{vcSend('bye');VC.offer=null;VC.state='idle';vcUI()});B('vcEnd',()=>vcHang(true));
  B('vcMute',()=>{VC.muted=!VC.muted;if(VC.stream)VC.stream.getAudioTracks().forEach(t=>t.enabled=!VC.muted);vcUI()})}
async function openLive(id){
  GS=newGS('live');GS.id=id;const my=GS;setupBoard();
  status('Yuklanmoqda','');await syncSkew();
  try{
    const {data,error}=await sb.from('games').select('*').eq('id',id).maybeSingle();
    if(my!==GS)return;
    if(error||!data){status("O'yin topilmadi",'');return}
    await applyRow(data,true);
  }catch(e){status('Xatolik',errMsg(e));return}
  if(my!==GS)return;
  pollT=setInterval(refreshLive,1500);tickT=setInterval(tick,200);
  gcInit(id);vcInit(id);startAds();
  try{chan=sb.channel('game-'+id).on('postgres_changes',{event:'*',schema:'public',table:'games',filter:'id=eq.'+id},p=>{if(p.new&&p.new.id===id&&my===GS)applyRow(p.new)}).subscribe()}catch(e){}
}
async function refreshLive(){
  const my=GS;if(!my||my.kind!=='live')return;
  try{const {data}=await sb.from('games').select('*').eq('id',my.id).maybeSingle();if(data&&my===GS)applyRow(data)}catch(e){}
}
async function applyRow(row,first){
  const my=GS;if(!my)return;
  const old=my.g;
  if(old&&row.updated_at===old.updated_at&&row.status===old.status&&row.moves.length===old.moves.length&&!first)return;
  if(old&&row.moves.length<old.moves.length&&row.status===old.status)return;
  my.g=row;
  my.me=ME?(row.white===ME.id?'w':row.black===ME.id?'b':null):null;
  const need=[row.white,row.black,row.creator].filter(i=>i&&!my.nm[i]);
  if(need.length){const m=await names(need);Object.assign(my.nm,m);if(my!==GS)return}
  const h=my.chess.history();let ok=h.length<=row.moves.length&&h.every((x,i)=>x===row.moves[i]);
  const before=h.length;
  if(!ok){my.chess=new Chess();for(const s of row.moves){if(!my.chess.move(s)){my.bad=true;break}}}
  else for(const s of row.moves.slice(h.length)){if(!my.chess.move(s)){my.bad=true;break}}
  const hv=my.chess.history({verbose:true});
  if(!first&&hv.length>before){const lm=hv[hv.length-1];beep(my.chess.in_check()?'chk':lm.captured?'cap':'move');if(my.me&&my.chess.turn()===my.me)notify('Global Chess','Navbat sizda: '+lm.san)}
  if(old&&old.status==='waiting'&&row.status==='active'){beep('ok');notify('Global Chess',"O'yin boshlandi")}
  if(my.view!=null&&my.view>=hv.length)my.view=null;
  my.sel=null;
  my.anchor=row.last_move_at?{w:row.wtime,b:row.btime,at:Date.parse(row.last_move_at)-skew}:null;
  if(old&&old.status==='active'&&row.status!=='active'){my.showEnd=true;beep('end');if(my.me){loadMe()}verifyEnd()}
  if(row.status==='finished'||row.status==='void')my.over=true;
  render();if(GC.gid===my.id)gcRender();
}
function verifyEnd(){
  const my=GS;if(!my||!my.g||my.g.status!=='finished'||my.verified)return;my.verified=true;
  const g=my.g,c=my.chess;let ok=true;
  if(my.bad)ok=false;
  else if(g.reason==='checkmate')ok=c.in_checkmate()&&(c.turn()==='w'?'0-1':'1-0')===g.result;
  else if(g.reason==='stalemate')ok=c.in_stalemate();
  else if(g.reason==='repetition')ok=c.in_threefold_repetition();
  else if(g.reason==='insufficient')ok=c.insufficient_material();
  else if(g.reason==='fifty')ok=c.in_draw();
  if(!ok&&my.me){toast("Natija shubhali ko'rindi, admin ko'rib chiqadi");rpc('report_game',{p_id:g.id}).catch(()=>{})}
}
function clockInfo(){
  const g=GS&&GS.g;if(!g||g.status==='waiting'||!g.base_ms)return null;
  const a=GS.anchor,n=g.moves.length,tm=n%2===0?'w':'b';
  const on=g.status==='active'&&n>=2;
  const rem=c=>{let v=c==='w'?g.wtime:g.btime;if(v==null)v=g.base_ms;if(on&&tm===c&&a)v-=(Date.now()-a.at);return Math.max(0,v)};
  return{rem,on,tm};
}
const fmtClk=ms=>{const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function tick(){
  const ci=clockInfo();if(!ci)return;
  ['w','b'].forEach(c=>{const el=$('#clk-'+c);if(!el)return;const v=ci.rem(c);el.hidden=false;el.textContent=fmtClk(v);el.classList.toggle('run',ci.on&&ci.tm===c);el.classList.toggle('low',v<20000)});
  if(ci.on&&GS.me&&ci.rem(ci.tm)<=0&&Date.now()-GS.claimT>1500){GS.claimT=Date.now();rpc('claim_timeout',{p_id:GS.id}).then(r=>r&&applyRow(r)).catch(()=>{})}
}
function pos(){if(GS.view==null)return GS.chess;const c=new Chess(GS.start||undefined);GS.chess.history().slice(0,GS.view).forEach(s=>c.move(s));return c}
function baseBottom(){return GS.me||'w'}
function bottomColor(){return GS.flip?opp(baseBottom()):baseBottom()}
function sqAt(i){let r=i>>3,f=i&7;if(bottomColor()==='b'){r=7-r;f=7-f}return'abcdefgh'[f]+(8-r)}
function canMoveNow(){
  if(!GS||GS.view!=null||GS.sending)return false;
  if(GS.kind==='practice'||GS.kind==='puzzle')return!GS.busy&&!GS.over&&GS.chess.turn()===GS.me;
  if(GS.kind==='live')return GS.g&&GS.g.status==='active'&&GS.me&&GS.chess.turn()===GS.me;
  return false;
}
function kingSq(c,ch){const b=ch.board();for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=b[r][f];if(p&&p.type==='k'&&p.color===c)return'abcdefgh'[f]+(8-r)}}
function drawBoard(){
  const ch=pos(),mine=canMoveNow();
  const tg=mine&&GS.sel?GS.chess.moves({square:GS.sel,verbose:true}):[];
  const hv=ch.history({verbose:true}),lm=hv.length?hv[hv.length-1]:(GS.view==null&&GS.last0)||null;
  const ck=ch.in_check()?kingSq(ch.turn(),ch):null;
  let h='';
  for(let i=0;i<64;i++){
    const sq=sqAt(i),p=ch.get(sq),f=sq.charCodeAt(0)-97,r=+sq[1];const c=['sq',(f+r)%2?'l':'d'];
    if(lm&&(lm.from===sq||lm.to===sq))c.push('lm');if(GS.sel===sq&&mine)c.push('sel');if(GS.hl.includes(sq))c.push('hl');
    const tm=tg.find(m=>m.to===sq);if(tm){c.push('tg');if(p||tm.flags.includes('e'))c.push('cp')}
    if(ck===sq)c.push('chk');
    h+=`<div class="${c.join(' ')}" data-sq="${sq}" role="gridcell">`;
    if((i&7)===0)h+=`<span class="co r">${sq[1]}</span>`;if(i>55)h+=`<span class="co f">${sq[0]}</span>`;
    if(p)h+=`<span class="pc t-${p.type} ${p.color==='w'?'pw':'pb'}">${GL[p.type]+VS}</span>`;h+='</div>';
  }
  const BE=$('#board');if(BE._h!==h){BE.innerHTML=h;BE._h=h}
  if(GS.view==null){if(GS._an!=null&&hv.length===GS._an+1&&lm&&lm.from)animChess(lm);GS._an=hv.length}
  const cen=sq=>{let f=sq.charCodeAt(0)-97,r=8-+sq[1];if(bottomColor()==='b'){f=7-f;r=7-r}return[f+.5,r+.5]};
  let arr=GS.arrows;
  if(GS.view!=null){arr=[];const a=GS.ana;if(a&&a.best[GS.view])arr=[{...U(a.best[GS.view]),c:'#22c55e',w:.18,o:.85}]}
  $('#ag').innerHTML=arr.map(a=>{const[x1,y1]=cen(a.from),[x2,y2]=cen(a.to);const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),k=(L-.45)/L,ux=dx/L,uy=dy/L,ex=x1+dx*k,ey=y1+dy*k,hw=(a.w||.2)*1.6,hl=.38,bx=x2-ux*.12,by=y2-uy*.12;
    return`<g opacity="${a.o||.85}"><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${a.c}" stroke-width="${a.w||.2}" stroke-linecap="round"/><polygon fill="${a.c}" points="${bx},${by} ${bx-ux*hl-uy*hw},${by-uy*hl+ux*hw} ${bx-ux*hl+uy*hw},${by-uy*hl-ux*hw}"/></g>`}).join('');
}
// shaxmat yurishi animatsiyasi: dona sirpanadi, olingan dona so'nadi
function animChess(lm){try{const el=$('#board'),cell=sq=>el.querySelector(`[data-sq="${sq}"]`);
  const slide=(f,t,d)=>{const a=cell(f),b=cell(t),pc=b&&b.querySelector('.pc');if(!a||!pc||!pc.animate)return;const A=a.getBoundingClientRect(),B=b.getBoundingClientRect();
    pc.style.zIndex=6;pc.animate([{transform:`translate(${A.left-B.left}px,${A.top-B.top}px) scale(1.12)`},{transform:`translate(${(A.left-B.left)*.15}px,${(A.top-B.top)*.15}px) scale(1.12)`,offset:.82},{transform:'translate(0,0) scale(1)'}],{duration:d||260,easing:'cubic-bezier(.35,.1,.2,1)'}).onfinish=()=>{pc.style.zIndex='';pc.animate([{transform:'scale(1)'},{transform:'scale(1.06,.94)'},{transform:'scale(1)'}],{duration:160})}};
  if(!(GS._drag&&Date.now()-GS._drag<1500))slide(lm.from,lm.to);GS._drag=0;
  if(lm.flags.includes('k'))slide('h'+lm.from[1],'f'+lm.from[1],320);if(lm.flags.includes('q'))slide('a'+lm.from[1],'d'+lm.from[1],320);
  if(lm.captured){const cs=lm.flags.includes('e')?lm.to[0]+lm.from[1]:lm.to;const c=cell(cs);if(c){const g=document.createElement('span');g.className=`pc t-${lm.captured} ${lm.color==='w'?'pb':'pw'} pgone`;g.textContent=GL[lm.captured]+VS;c.appendChild(g);
    g.animate([{opacity:1,transform:'scale(1)'},{opacity:1,transform:'scale(1.2)',filter:'brightness(1.8)',offset:.35},{opacity:0,transform:'scale(.2) rotate(40deg)'}],{duration:420,delay:150,easing:'ease-in',fill:'both'}).onfinish=()=>g.remove();
    if(c.animate)c.animate([{boxShadow:'inset 0 0 0 0 rgba(239,68,68,0)'},{boxShadow:'inset 0 0 30px 6px rgba(239,68,68,.55)'},{boxShadow:'inset 0 0 0 0 rgba(239,68,68,0)'}],{duration:600,delay:120})}}
  if(lm.san&&lm.san.includes('+')){const ch=pos();const k=kingSq(ch.turn(),ch);const kc=k&&cell(k);if(kc&&kc.animate)kc.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:260,delay:260,iterations:2})}
}catch(e){}}
function playerRow(c){
  const g=GS.g,ch=pos();let p=null,nm,sub='';
  if(GS.kind==='practice'){if(c===GS.me){p=ME;nm=ME?ME.username:'Siz';sub=ME?String(ME.rating):''}else{p={avatar:'a8'};nm='Stockfish';sub=LV[GS.lvl].n}}
  else if(GS.kind==='puzzle'){if(c===GS.me){p=ME;nm=ME?ME.username:'Siz';sub='Siz yechasiz'}else{p={avatar:'a8'};nm=GS.lesson?'Ustoz':'Masala';sub=GS.pz.title}}
  else{const id=g&&(c==='w'?g.white:g.black);p=id&&GS.nm[id];nm=p?p.username:(g&&g.status==='waiting'?'Raqib kutilmoqda':'?');sub=p?`${p.rating}`:''}
  const cnt={w:{p:8,n:2,b:2,r:2,q:1},b:{p:8,n:2,b:2,r:2,q:1}};
  for(const row of ch.board())for(const x of row)if(x&&x.type!=='k')cnt[x.color][x.type]--;
  const mat=x=>Object.keys(cnt[x]).reduce((s,k)=>s+Math.max(0,cnt[x][k])*PVAL[k],0);
  const o=opp(c),caps=['q','r','b','n','p'].map(k=>(GL[k]+VS).repeat(Math.max(0,cnt[o][k]))).join('');
  const diff=mat(o)-mat(c);
  const link=p&&p.username&&GS.kind==='live'?`<a class="nm" href="#/u/${encodeURIComponent(p.username)}">${esc(nm)}${vb(p)}</a>`:`<span class="nm">${esc(nm)}${vb(p)}</span>`;
  return`${avHtml(p,'sm')}<div class="pi"><b>${p&&p.country?flag(p.country)+' ':''}${link}</b><small>${esc(sub)} <span class="cap">${GS.kind==='puzzle'?'':caps}</span>${diff>0&&GS.kind!=='puzzle'?` +${diff}`:''}</small></div><span class="clk" id="clk-${c}" hidden></span>`;
}
function status(x,s,think){const e=$('#status');e.textContent=x;e.className=think?'think':'';$('#sub').textContent=s||''}
function updEval(on,noCalc){
  const bar=$('#evb');if(!bar)return;bar.hidden=!on;if(!on)return;
  const my=GS,fen=my.chess.fen(),paint=()=>{const e=my.ev;if(!e||my!==GS)return;const top=bottomColor()==='b';const w=$('#evbW');w.style.height=e.pct+'%';w.style.top=top?'0':'';w.style.bottom=top?'':'0';$('#evbT').textContent=e.txt;$('#evbT').className=e.pct>=50?(top?'tp':'bt'):(top?'bt':'tp')};
  paint();if(noCalc||my.evFen===fen)return;my.evFen=fen;
  const g=new Chess(fen);if(g.in_checkmate()){my.ev={pct:g.turn()==='w'?0:100,txt:'#'};paint();return}if(g.game_over()){my.ev={pct:50,txt:'½'};paint();return}
  analyze(fen,{multipv:1,skill:20,t:350}).then(an=>{if(my!==GS||my.chess.fen()!==fen||!an.lines.length)return;const l=an.lines[0],sg=g.turn()==='w'?1:-1;
    let pct,txt;if(l.mate!=null){const m=l.mate*sg;pct=m>0?100:0;txt='M'+Math.abs(l.mate)}else{const cp=l.cp*sg;pct=Math.round(50+50*(2/(1+Math.exp(-0.004*cp))-1));txt=(Math.abs(cp)/100).toFixed(1)}
    my.ev={pct:Math.max(3,Math.min(97,pct)),txt};paint()}).catch(()=>{});
}
function autoOn(){return SET.autoHint!==false}
// Admin kuzatuvchi sifatida: jonli o'yinni real vaqtda tahlil qilish (o'zi o'ynayotgan o'yinda emas)
function canWatch(){return false;const g=GS&&GS.g;return !!(GS&&ME&&ME.is_admin&&GS.kind==='live'&&g&&g.status==='active'&&!GS.me&&g.white!==ME.id&&g.black!==ME.id)}
const evOf=(l,turn)=>{const sg=turn==='w'?1:-1;if(l.mate!=null){const m=l.mate*sg;return{pct:m>0?97:3,txt:'M'+Math.abs(l.mate),s:(m>0?'+':'-')+'M'+Math.abs(l.mate)}}const cp=l.cp*sg;return{pct:Math.max(3,Math.min(97,Math.round(50+50*(2/(1+Math.exp(-0.004*cp))-1)))),txt:(Math.abs(cp)/100).toFixed(1),s:(cp>=0?'+':'')+(cp/100).toFixed(2)}};
function watchAna(){
  const my=GS,ch=pos(),fen=ch.fen();if(my.wFen===fen)return;my.wFen=fen;my.arrows=[];
  if(ch.in_checkmate()){my.ev={pct:ch.turn()==='w'?0:100,txt:'#'};my.wInfo={fen,mate:true};return}
  if(ch.game_over()){my.ev={pct:50,txt:'½'};my.wInfo={fen,draw:true};return}
  my.wInfo={fen,busy:true};
  analyze(fen,{multipv:3,skill:20,t:1200}).then(an=>{if(my!==GS||my.wFen!==fen||!an.lines.length||!canWatch())return;
    const turn=ch.turn(),cols=['#22c55e','#38bdf8','#94a3b8'];
    my.arrows=an.lines.slice(0,3).map((l,i)=>({...U(l.pv[0]),c:cols[i],w:i?.13:.22,o:i?.55:.92}));
    my.ev=evOf(an.lines[0],turn);my.wInfo={fen,turn,lines:an.lines.map(l=>({e:evOf(l,turn).s,pv:pvSan(fen,l.pv,6),d:l.d}))};render()}).catch(()=>{});
}
function renderWatch(on){const c=$('#watchCard');if(!c)return;c.hidden=!on;if(!on)return;const w=GS.wInfo;const b=$('#watchBox');
  if(!w){b.innerHTML='';return}
  if(w.mate||w.draw){b.innerHTML=`<p class="say">${w.mate?'Mat.':'Durang pozitsiya.'}</p>`;return}
  if(w.busy||!w.lines){b.innerHTML='<p class="mute think">Stockfish hisoblayapti...</p>';return}
  const l=w.lines[0];
  b.innerHTML=`<div class="wtop"><div><small class="mute">Baho (oq nuqtai nazaridan)</small><b class="wev">${esc(l.e)}</b></div><div><small class="mute">Eng yaxshi yurish (${w.turn==='w'?'oq':'qora'})</small><b class="wbm">${esc(l.pv[0]||'')}</b></div></div>
   <div class="list">${w.lines.map((x,i)=>`<div class="li"><span class="wdot" style="background:${['#22c55e','#38bdf8','#94a3b8'][i]}"></span><div class="grow"><b>${esc(x.pv[0]||'')}</b> <small style="display:inline">${esc(x.e)}</small><small>${esc(x.pv.slice(1).join(' '))}</small></div></div>`).join('')}</div>
   <small class="mute">Stockfish · chuqurlik ${l.d||'?'} · har yurishdan keyin yangilanadi</small>`}
function canAdvise(){const g=GS&&GS.g;if(!(GS&&ME&&ME.is_admin))return false;if(GS.kind==='practice')return true;
  if(!(GS.kind==='live'&&g&&!g.rated&&GS.me&&g.status==='active'))return false;
  // server tasdig'i: admin huquqi va o'yin sharti backendda tekshiriladi
  if(GS.asOk==null&&!GS.asAsk){const my=GS;my.asAsk=1;rpc('assist_allowed',{p_gid:g.id}).then(v=>{my.asOk=v===true;if(my===GS)render()},()=>{my.asOk=false})}
  return GS.asOk===true}
function render(){
  if(!GS)return;
  const g=GS.g,b=bottomColor();
  $('#topP').innerHTML=playerRow(opp(b));$('#botP').innerHTML=playerRow(b);
  drawBoard();renderMoves();renderStatus();renderCtl();renderEnd();
  const canAdv=canAdvise(),cw=canWatch();if(cw)watchAna();else if(GS.wFen){GS.wFen=null;GS.wInfo=null;GS.arrows=[]}updEval(canAdv||cw,cw);renderWatch(cw);
  $('#advCard').hidden=!canAdv;$('#hintTxt').textContent=GS.hint||'';
  if(canAdv&&autoOn()&&!GS.over&&!GS.busy&&GS.view==null&&GS.chess.turn()===GS.me){const f=GS.chess.fen();if(GS.hintFen!==f){GS.hintFen=f;setTimeout(()=>{if(GS&&GS.chess.fen()===f&&!GS.busy){hintAuto=true;$('#hintBtn').click()}},250)}}
  $('#drawBanner').hidden=!(GS.kind==='live'&&g&&g.status==='active'&&g.draw_by&&GS.me&&g.draw_by!==ME.id);
  const sh=GS.kind==='live'&&g&&g.status==='waiting'&&ME&&g.creator===ME.id&&!g.tid;
  $('#shareBox').hidden=!sh;
  if(sh)$('#shareInp').value=location.origin+location.pathname+'#/g/'+g.id;
  renderAna();tick();
}
function renderMoves(){
  const hs=GS.chess.history(),cur=GS.view==null?hs.length:GS.view;let h='';const a=GS.ana;
  const q=i=>a&&a.cls[i]?(a.cls[i]==='??'?' q2':' q1'):'';const qs=i=>a&&a.cls[i]?a.cls[i]:'';
  const off=GS.start&&GS.start.split(' ')[1]==='b'?1:0;
  for(let i=0;i<hs.length;i++){const k=i+off;if(k%2===0||i===0)h+=`<span class="n">${Math.floor(k/2)+1}.</span>`+(k%2===1?'<span></span>':'');h+=`<span data-p="${i+1}" class="${cur===i+1?'cur':''}${q(i)}">${esc(hs[i])}${qs(i)}</span>`}
  const ol=$('#moves');ol.innerHTML=h||'<span class="n"></span><span style="grid-column:2/4;color:var(--mute);cursor:default">Hali yurish yo\'q</span>';
  if(GS.view==null)ol.scrollTop=ol.scrollHeight;
  $$('#moves [data-p]').forEach(s=>s.onclick=()=>{const p=+s.dataset.p;GS.view=p>=hs.length?null:p;GS.arrows=[];render()});
}
function renderStatus(){
  renderLesson();
  const g=GS.g,ch=GS.chess;
  if(GS.kind==='puzzle'&&GS.rush){const r=GS.rush,ms=Math.max(0,r.end-Date.now()),t2=`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;
    if(r.done)return status(`Natija: ${r.score} ta masala`,r.msg||'');
    return status(`⏱ ${t2}  ·  ✓ ${r.score}`,`${'❌'.repeat(r.strikes)}${'▫️'.repeat(3-r.strikes)}  ${GS.me==='w'?'Oq':'Qora'} yuradi · ${GS.pz.title}`)}
  if(GS.kind==='puzzle'&&GS.lesson){const L=GS.lesson;if(!L.st.sol)return status(L.l.title,'Diqqat bilan o\'qing va keyingi qadamga o\'ting.');
    if(GS.over)return status(GS.pzOk?"To'g'ri! Barakalla":'Yechim ko\'rsatildi','Keyingi qadamga o\'ting.');
    return status(GS.pzMsg||((GS.me==='w'?'Oq':'Qora')+' yuradi'),GS.pzSub||'Topshiriqni bajaring.')}
  if(GS.kind==='puzzle'){if(GS.view!=null){status('Yurishlar tarixi','');return}
    if(GS.over){status(GS.pzOk?'To\'g\'ri! Masala yechildi':'Yechim ko\'rsatildi',GS.pzMsg||'');return}
    status(GS.pzMsg||((GS.me==='w'?'Oq':'Qora')+' yuradi'),GS.pzSub||`${GS.pz.title}. Eng kuchli yurishni toping.`);return}
  if(GS.kind==='practice'){
    if(GS.over)return status(GS.endT||'',GS.endS||'');
    if(GS.busy){status("Stockfish o'ylayapti",'',true);return}
    status(ch.in_check()?'Shox! Navbat sizda':'Navbat sizda',ch.in_check()?'Shohingizni himoya qiling.':'Donani bosing yoki suring.');return}
  if(!g)return;
  if(g.status==='waiting'){
    if(ME&&g.creator===ME.id)status('Raqib kutilmoqda',`${TCS[g.tc].n} · ${g.rated?'reytingli':"do'stona"}${g.tid?' · turnir':''}. Raqib topilishi bilan o'yin boshlanadi.`,true);
    else status("O'yin boshlanmagan","Qo'shilish tugmasini bosing.");return}
  if(g.status==='void'){status('O\'yin bekor qilindi',REASON[g.reason]||'');return}
  if(g.status==='finished'){const {t:x,s}=endTexts();status(x,s);return}
  if(GS.view!=null){status('Yurishlar tarixi','Oxirgi holatga qaytish uchun » ni bosing.');return}
  if(GS.me){const mine=ch.turn()===GS.me;status(mine?(ch.in_check()?'Shox! Navbat sizda':'Navbat sizda'):"Raqib o'ylayapti",mine?'Donani bosing yoki suring.':(g.tid?'Turnir o\'yini':g.rated?'Reytingli o\'yin':"Do'stona o'yin"),!mine)}
  else status((ch.turn()==='w'?'Oq':'Qora')+' yuradi','Siz tomoshabinsiz.');
}
function endTexts(){
  const g=GS.g;if(GS.kind==='practice')return{t:GS.endT||'',s:GS.endS||''};
  const r=g.result,me=GS.me,why=REASON[g.reason]||'';
  let x;
  if(r==='1/2-1/2')x=t('drawn');
  else if(!me)x=(r==='1-0'?'Oq':'Qora')+' yutdi';
  else x=((r==='1-0')===(me==='w'))?t('win'):t('lose');
  let s=why;
  if(g.rated&&g.wdelta!=null&&me){const d=me==='w'?g.wdelta:g.bdelta,nr=(me==='w'?g.wr:g.br)+d;const won=r!=='1/2-1/2'&&((r==='1-0')===(me==='w'));s+=`${why?'. ':''}Reyting: ${nr} (${d>=0?'+':''}${d}). Tanga: +${r==='1/2-1/2'?3:won?10:1}`}
  return{t:x,s};
}
function renderEnd(){
  const ov=$('#endOv');
  const done=GS.kind==='practice'?GS.over:GS.kind==='puzzle'?false:(GS.g&&GS.g.status==='finished');
  if(!(GS.showEnd&&done&&GS.view==null)){ov.hidden=true;return}
  const {t:x,s}=endTexts();$('#endTitle').textContent=x;$('#endSub').textContent=s;
  const b=$('#endBtns');b.innerHTML='';
  const mk=(txt,cls,fn)=>{const e=document.createElement('button');e.textContent=txt;e.className='btn '+(cls||'line');e.onclick=fn;b.append(e)};
  if(GS.kind==='practice'){mk('Yana o\'ynash','gold',()=>startPractice());mk('Tahlil','line',()=>{GS.showEnd=false;runAnalysis()})}
  else{if(GS.g.tid)mk('Turnirga qaytish','gold',()=>go('#/t/'+GS.g.tid));else mk(t('newGame'),'gold',()=>go('#/play'));if(ME&&ME.is_admin)mk('Tahlil','line',()=>{GS.showEnd=false;runAnalysis()});mk('Yopish','ghost',()=>{GS.showEnd=false;render()})}
  ov.hidden=false;
}
function renderCtl(){
  const c=$('#gCtl');c.innerHTML='';const g=GS.g;
  const mk=(ic,txt,fn,o)=>{o=o||{};const e=document.createElement('button');e.className='gb'+(o.warn?' warn':'');e.innerHTML=svg(ic)+`<span>${esc(txt)}</span>`;e.disabled=!!o.dis;e.onclick=fn;c.append(e);return e};
  const flip=()=>mk('flip',t('flip'),()=>{GS.flip=!GS.flip;GS.arrows=[];render()});
  const anaBtn=()=>mk('graph',t('analysis'),runAnalysis,{dis:GS.ana&&GS.ana.running});
  if(GS.kind==='puzzle'&&GS.rush){if(GS.rush.done){mk('bolt','Yana',()=>startRush());mk('puzzle','Masalalar',()=>go('#/puzzles'))}else mk('flag','Tugatish',()=>rushEnd('Siz tugatdingiz'));flip();return}
  if(GS.kind==='puzzle'&&GS.lesson){const L=GS.lesson;
    if(L.st.sol&&!GS.over){mk('bulb','Ko\'rsatma',()=>{const u=GS.pz.sol[GS.step];GS.hl=[u.slice(0,2)];GS.hinted=true;drawBoard()});mk('puzzle','Yechim',showSolution)}
    mk('back','Oldingi',()=>go(`#/learn/${L.l.id}/${L.idx-1}`),{dis:!L.idx});
    if(GS.over)mk('bolt',L.idx+1<L.l.steps.length?'Keyingi':'Tugatish',lessonNext);
    mk('puzzle','Darslar',()=>go('#/learn'));return}
  if(GS.kind==='puzzle'){
    mk('bulb','Ko\'rsatma',()=>{if(GS.over)return;const u=GS.pz.sol[GS.step];GS.hl=[u.slice(0,2)];GS.hinted=true;drawBoard()},{dis:GS.over});
    mk('puzzle','Yechim',showSolution,{dis:GS.over});
    mk('bolt','Keyingi',nextPuzzle);flip();return}
  const advBtns=()=>{if(!canAdvise()||GS.over)return;mk('bulb','Maslahat',()=>$('#hintBtn').click(),{dis:GS.busy});const a=mk('bolt',autoOn()?'Strelka ✓':'Strelka',()=>{SET.autoHint=!autoOn();saveSet();if(!autoOn()){GS.arrows=[];GS.hint=''}else GS.hintFen=null;render()});if(autoOn())a.classList.add('on')};
  if(GS.kind==='practice'){
    advBtns();
    mk('back',t('undo'),practiceUndo,{dis:!GS.chess.history().length||GS.busy});
    mk('bot',t('newGame'),()=>go('#/bot'));if(GS.over)anaBtn();flip();return}
  if(!g)return;
  if(g.status==='waiting'){
    if(ME&&g.creator===ME.id)mk('flag',t('abort'),async()=>{try{if(g.tid)await rpc('tour_leave',{p_tid:g.tid}).catch(()=>{});await rpc('cancel_game',{p_id:g.id})}catch(e){}go(g.tid?'#/t/'+g.tid:'#/play')},{warn:true});
    else if(ME)mk('bolt',t('join'),async()=>{try{const r=await rpc('join_game',{p_id:g.id});await applyRow(r)}catch(e){toast(errMsg(e));refreshLive()}});
    else mk('user',t('login'),()=>showAuth(location.hash));
    return}
  if(g.status==='active'&&GS.me){advBtns();
    const n=g.moves.length;
    if(n<2)mk('flag',t('abort'),async()=>{try{const r=await rpc('abort_game',{p_id:g.id});await applyRow(r)}catch(e){toast(errMsg(e))}},{warn:true});
    else mk('half',t('draw'),async()=>{try{const r=await rpc('offer_draw',{p_id:g.id});if(r)await applyRow(r);toast('Taklif yuborildi')}catch(e){toast(errMsg(e))}},{dis:g.draw_by===ME.id});
    const rb=mk('flag',t('resign'),async()=>{
      if(!GS.rs){GS.rs=setTimeout(()=>{GS.rs=null;if(GS)renderCtl()},3000);rb.querySelector('span').textContent='Rostdanmi?';return}
      clearTimeout(GS.rs);GS.rs=null;try{const r=await rpc('resign',{p_id:g.id});await applyRow(r)}catch(e){toast(errMsg(e))}},{warn:true});
    if(GS.rs)rb.querySelector('span').textContent='Rostdanmi?';
  }
  const isAdm=!!(ME&&ME.is_admin);
  if(isAdm&&g.status==='void'&&g.moves.length)anaBtn();
  if(g.status==='finished'){if(isAdm)anaBtn();if(g.tid)mk('trophy','Turnir',()=>go('#/t/'+g.tid));else mk('bolt',t('newGame'),()=>go('#/play'));if(GS.me&&!g.reported)mk('shield',t('report'),async()=>{try{await rpc('report_game',{p_id:g.id});toast('Shikoyat yuborildi');refreshLive()}catch(e){toast(errMsg(e))}})}
  flip();
}
$('#drawYes').onclick=async()=>{try{const r=await rpc('answer_draw',{p_id:GS.id,p_accept:true});await applyRow(r)}catch(e){toast(errMsg(e))}};
$('#drawNo').onclick=async()=>{try{const r=await rpc('answer_draw',{p_id:GS.id,p_accept:false});await applyRow(r)}catch(e){toast(errMsg(e))}};
$('#shareCopy').onclick=()=>{const i=$('#shareInp');try{navigator.clipboard.writeText(i.value).then(()=>toast('Nusxa olindi'),()=>i.select())}catch(e){i.select()}};
function navMove(d){if(!GS)return;const n=GS.chess.history().length,c=GS.view==null?n:GS.view,nx=d===-99?0:d===99?n:Math.max(0,Math.min(n,c+d));GS.view=nx>=n?null:nx;GS.arrows=[];render()}
$('#nPrev').onclick=()=>navMove(-1);$('#nNext').onclick=()=>navMove(1);$('#nFirst').onclick=()=>navMove(-99);$('#nLive').onclick=()=>navMove(99);
addEventListener('keydown',e=>{if($('#v-game').hidden||/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;if(e.key==='ArrowLeft')navMove(-1);else if(e.key==='ArrowRight')navMove(1);else if(e.key==='Escape'&&GS&&GS.sel){GS.sel=null;render()}});

/* surish va bosish */
let drag=null;
$('#board').addEventListener('pointerdown',e=>{
  const el=e.target.closest('.sq');if(!el||!GS||!canMoveNow())return;
  const sq=el.dataset.sq,p=GS.chess.get(sq);
  if(GS.sel&&GS.sel!==sq&&GS.chess.moves({square:GS.sel,verbose:true}).some(m=>m.to===sq)){tryMove(GS.sel,sq);return}
  if(p&&p.color===GS.me){GS.sel=sq;GS.arrows=[];drawBoard();
    const pc=$('#board').querySelector(`[data-sq="${sq}"] .pc`);
    if(pc){const gh=pc.cloneNode(true);gh.classList.add('dragghost');gh.style.width=pc.offsetWidth+'px';gh.style.height=pc.offsetHeight+'px';gh.style.fontSize=getComputedStyle(pc).fontSize;drag={sq,gh,pc,x:e.clientX,y:e.clientY,moved:false};e.preventDefault()}
  }else{GS.sel=null;drawBoard()}
});
addEventListener('pointermove',e=>{if(!drag)return;if(!drag.moved){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;drag.moved=true;document.body.append(drag.gh);drag.pc.style.opacity=.25}drag.gh.style.left=e.clientX+'px';drag.gh.style.top=e.clientY+'px'});
function endDrag(e){if(!drag)return;const d=drag;drag=null;d.gh.remove();d.pc.style.opacity='';if(!d.moved||!e||!GS)return;
  const x=document.elementFromPoint(e.clientX,e.clientY),s=x&&x.closest&&x.closest('.sq');
  if(s&&s.dataset.sq!==d.sq&&GS.chess.moves({square:d.sq,verbose:true}).some(m=>m.to===s.dataset.sq)){GS._drag=Date.now();tryMove(d.sq,s.dataset.sq)}}
addEventListener('pointerup',endDrag);addEventListener('pointercancel',()=>endDrag());
function tryMove(from,to){
  const p=GS.chess.get(from);
  if(p&&p.type==='p'&&(to[1]==='8'||to[1]==='1')){
    $('#promoBtns').innerHTML=['q','r','b','n'].map(k=>`<button data-k="${k}" aria-label="${NAME[k]}"><i class="pimg" style="background-image:url(pieces/${GS.me}${k.toUpperCase()}.svg)"></i></button>`).join('');
    $('#promoOv').hidden=false;
    $('#promoBtns').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('#promoOv').hidden=true;doMove({from,to,promotion:b.dataset.k})};return}
  doMove({from,to,promotion:'q'});
}
async function doMove(mv){
  if(!GS||!canMoveNow())return;const my=GS;
  const m=my.chess.move(mv);if(!m)return;
  beep(my.chess.in_check()?'chk':m.captured?'cap':'move');
  my.sel=null;my.arrows=[];my.hint='';my.hl=[];
  if(my.kind==='practice'){render();practiceAfterUser();return}
  if(my.kind==='puzzle'){puzzleMove(m);return}
  my.sending=true;render();
  let res=null,reason=null;
  if(my.chess.game_over()){
    if(my.chess.in_checkmate()){res=my.me==='w'?'1-0':'0-1';reason='checkmate'}
    else{res='1/2-1/2';reason=my.chess.in_stalemate()?'stalemate':my.chess.in_threefold_repetition()?'repetition':my.chess.insufficient_material()?'insufficient':'fifty'}
  }
  try{
    const r=await rpc('make_move',{p_id:my.id,p_san:m.san,p_result:res,p_reason:reason});
    my.sending=false;if(my===GS)await applyRow(r);
  }catch(e){
    my.sending=false;toast(errMsg(e));
    if(my===GS){my.g=Object.assign({},my.g,{updated_at:'x'});refreshLive()}
  }
}

/* ---------- mashq ---------- */
function startPractice(){
  if(location.hash!=='#/bot/play'){history.replaceState(null,'','#/bot/play')}
  leave.forEach(f=>{try{f()}catch(e){}});leave=[];stopGame();GS=newGS('practice');startAds();GS.lvl=BOT.lvl;
  const c=BOT.col;GS.me=c==='r'?(Math.random()<.5?'w':'b'):c;
  show('game');setupBoard();$('#endOv').hidden=true;GS.g=null;
  render();if(GS.me==='b')practiceEngine();
}
function practiceEnd(){
  const ch=GS.chess;if(!ch.game_over())return false;GS.over=true;GS.showEnd=true;beep('end');
  if(ch.in_checkmate()){const won=ch.turn()!==GS.me;GS.endT=won?t('win')+'!':'Stockfish yutdi';GS.endS='Mat'}
  else{GS.endT=t('drawn');GS.endS=ch.in_stalemate()?'Pat':ch.in_threefold_repetition()?'Uch marta takrorlanish':ch.insufficient_material()?'Donalar yetarli emas':'50 yurish qoidasi'}
  render();return true;
}
function practiceAfterUser(){if(practiceEnd())return;practiceEngine()}
async function practiceEngine(){
  const my=GS;my.busy=true;render();const L=LV[my.lvl];
  const an=await analyze(my.chess.fen(),{multipv:1,skill:L.skill,t:L.t});
  if(my!==GS||my.over||!an.best)return;
  const m=my.chess.move(U(an.best));my.busy=false;beep(my.chess.in_check()?'chk':m&&m.captured?'cap':'move');
  if(practiceEnd())return;render();
}
function practiceUndo(){
  if(!GS||GS.busy)return;GS.over=false;GS.showEnd=false;GS.ana=null;$('#endOv').hidden=true;
  GS.chess.undo();if(GS.chess.turn()!==GS.me&&GS.chess.history().length)GS.chess.undo();
  GS.arrows=[];GS.hint='';GS.sel=null;GS.view=null;render();
  if(GS.chess.turn()!==GS.me)practiceEngine();
}
let hintAuto=false;
$('#hintBtn').onclick=async()=>{
  if(!GS||!ME||!ME.is_admin)return;
  if(GS.kind==='live'&&(!GS.g||GS.g.rated||!canAdvise()))return;
  const my=GS,ch=pos(),fen=ch.fen();my.hint='Tahlil qilyapman...';render();
  const an=await analyze(fen,{multipv:3,skill:20,t:900});
  if(my!==GS||!an.lines.length)return;
  const cols=['#22c55e','#38bdf8','#94a3b8'];
  const one=hintAuto;hintAuto=false;
  my.arrows=an.lines.slice(0,one?1:3).map((l,i)=>({...U(l.pv[0]),c:cols[i],w:i?.14:.22,o:i?.6:.9}));
  const s=an.lines.map(l=>pvSan(fen,l.pv,1)[0]);
  my.hint=`Eng yaxshi yurish: ${s[0]} (baho ${fmtEv(an.lines[0])}).${s.length>1?' Boshqa variantlar: '+s.slice(1).join(', ')+'.':''}\n\n${explain(fen,an.lines[0].pv[0],an)}`;
  render();
};

/* ---------- masala o'yini ---------- */
/* ---------- masala yugurish ---------- */
function startRush(){const sh=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  const list=[...sh(PZ.filter(p=>p.lv===1)),...sh(PZ.filter(p=>p.lv===2)),...sh(PZ.filter(p=>p.lv===3))];
  GS=newGS('puzzle');GS.rush={i:-1,score:0,strikes:0,end:Date.now()+180000,list,done:false};setupBoard();rushNext();
  const my=GS,T=setInterval(()=>{if(GS!==my||my.rush.done){clearInterval(T);return}if(Date.now()>=my.rush.end)rushEnd('Vaqt tugadi');else renderStatus()},250);onLeave(()=>clearInterval(T))}
function rushNext(){const my=GS,r=my.rush;r.i++;if(r.i>=r.list.length){rushEnd('Barcha masalalar yechildi!');return}
  const pz=r.list[r.i];my.pz=pz;my.start=pz.fen;my.chess=new Chess(pz.fen);my.me=my.chess.turn();my.step=0;my.fails=0;my.over=false;my.busy=false;my.sel=null;my.hl=[];my.arrows=[];render()}
async function rushEnd(why){const my=GS,r=my.rush;if(r.done)return;r.done=true;my.over=true;my.busy=true;beep('end');r.msg=why;render();
  let res=null;if(ME){try{res=await rpc('rush_submit',{p_score:r.score});if(res.gain){ME.coins+=res.gain;renderTop()}}catch(e){toast(errMsg(e))}}
  let top=[];try{top=await rpc('rush_top')}catch(e){}
  if(my!==GS)return;
  modal(`<div class="rushres"><div class="rbig">${r.score}</div><b>ta masala · ${esc(why)}</b>${res?`<p>${res.record?'🏆 Yangi rekord!':'Sizning rekordingiz: '+res.best} · Reytingda ${res.rank}-o'rin${res.gain?` · +${res.gain} tanga`:''}</p>`:'<p class="mute">Natijani saqlash uchun kiring.</p>'}
    <h3 style="margin-top:6px">Eng yaxshilar</h3><div class="list">${top.slice(0,10).map((p,i)=>`<div class="li"><span class="rkn">${i+1}</span>${avHtml(p,'sm')}<div class="grow">${flag(p.country)} ${esc(p.username)}</div><span class="val">${p.score}</span></div>`).join('')||'<p class="mute">Hali hech kim yo\'q.</p>'}</div>
    <div class="stack" style="margin-top:10px"><button class="btn gold" id="rAgain">Yana o'ynash</button><button class="btn line" data-close>Yopish</button></div></div>`,b=>{b.querySelector('#rAgain').onclick=()=>{$('#modal').hidden=true;startRush()}})}
function openPuzzle(id){
  const pz=findPz(id);if(!pz){status('Masala topilmadi','');return}
  GS=newGS('puzzle');GS.pz=pz;GS.start=pz.fen;GS.chess=new Chess(pz.fen);GS.me=GS.chess.turn();GS.step=0;GS.pzOk=false;GS.fails=0;setupBoard();render();
}
/* ---------- PWA va push ---------- */
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function installHelp(){
  if(isStandalone()){toast("Ilova allaqachon o'rnatilgan");return}
  modal(isIOS?`<h3>📲 iPhone'ga o'rnatish</h3><ol class="ckrl"><li><b>Safari</b>da oching (Chrome emas).</li><li>Pastdagi <b>Ulashish</b> tugmasini bosing (kvadrat va yuqoriga strelka).</li><li><b>"На экран «Домой»"</b> yoki <b>"Add to Home Screen"</b> ni tanlang.</li><li><b>Qo'shish</b> ni bosing. Bosh ekranda Global Chess belgisi paydo bo'ladi.</li><li>Ilovani o'sha belgidan oching va Sozlamalarda telefon bildirishnomalarini yoqing.</li></ol><button class="btn gold" data-close>Tushunarli</button>`
    :`<h3>📲 Telefonga o'rnatish</h3><ol class="ckrl"><li>Brauzer menyusini oching (⋮).</li><li><b>"Ilovani o'rnatish"</b> yoki <b>"Bosh ekranga qo'shish"</b> ni tanlang.</li><li>Tasdiqlang. Global Chess oddiy ilova kabi ochiladi.</li></ol><button class="btn gold" data-close>Tushunarli</button>`)}
const b64u=s=>{const p='='.repeat((4-s.length%4)%4);const r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(r,c=>c.charCodeAt(0))};
async function pushBox(){
  const e=$('#pushBox');if(!e||!ME)return;
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){
    e.innerHTML=isIOS&&!isStandalone()?`<p class="mute" style="margin:0 0 8px">iPhone'da bildirishnoma olish uchun avval saytni ilova qilib o'rnating (iOS 16.4 yoki yangisi kerak).</p><button class="btn gold sm" id="pIns">Qanday o'rnatiladi?</button>`:'<p class="mute" style="margin:0">Bu brauzer bildirishnomalarni qo\'llamaydi.</p>';
    const b=$('#pIns');if(b)b.onclick=installHelp;return}
  const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();const on=!!sub&&Notification.permission==='granted';
  e.innerHTML=`<div class="row" style="justify-content:space-between;gap:8px"><span class="mute">${Notification.permission==='denied'?"Bildirishnomalar brauzer sozlamalarida taqiqlangan.":on?'Yoqilgan: shu qurilmaga xabar keladi.':'Yangi xabar, o\'yin va turnirlar haqida shu qurilmaga xabar kelsin.'}</span><button class="sw${on?' on':''}" id="pushOn" aria-label="Telefon bildirishnomalari"></button></div>`;
  $('#pushOn').onclick=async()=>{try{
    if(on){await authApi('/push/unsubscribe',{endpoint:sub.endpoint}).catch(()=>{});await sub.unsubscribe();toast("O'chirildi");return pushBox()}
    const perm=await Notification.requestPermission();if(perm!=='granted'){toast('Ruxsat berilmadi');return pushBox()}
    const {key}=await authApi('/push/key');const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)});
    await authApi('/push/subscribe',s.toJSON());toast('Bildirishnomalar yoqildi');pushBox()}catch(x){toast(errMsg(x));pushBox()}};
}

/* ---------- telegram ---------- */
async function tgBox(){
  const e=$('#tgBox');if(!e||!ME)return;let st;try{st=await rpc('tg_status')}catch(x){e.innerHTML='';return}
  if(!st.bot){e.innerHTML='<p class="mute" style="margin:0">Telegram bot hali sozlanmagan.</p>';return}
  e.innerHTML=st.linked?`<div class="row" style="justify-content:space-between;gap:8px"><span>✅ Ulangan: <a href="https://t.me/${esc(st.bot)}" target="_blank" rel="noopener">@${esc(st.bot)}</a></span><button class="sw${st.enabled?' on':''}" id="tgOn" aria-label="Bildirishnomalar"></button></div><button class="btn line sm" id="tgOff" style="margin-top:8px">Uzish</button>`
    :`<p class="mute" style="margin:0 0 8px">Yangi xabar, do'stlik so'rovi, o'yiningizga kimdir qo'shilganda va turnir boshlanishidan oldin Telegramga xabar keladi.</p><button class="btn gold sm" id="tgLink">Telegramni ulash</button>`;
  const l=$('#tgLink');if(l)l.onclick=async()=>{const w=window.open('','_blank');try{const c=await rpc('tg_link_code');const u=`https://t.me/${st.bot}?start=${c}`;if(w)w.location=u;else location.href=u;toast('Telegramda "Start" ni bosing');let n=0;const T=setInterval(async()=>{n++;const s2=await rpc('tg_status').catch(()=>null);if((s2&&s2.linked)||n>40){clearInterval(T);tgBox()}},3000)}catch(x){if(w)w.close();toast(errMsg(x))}};
  const o=$('#tgOn');if(o)o.onclick=()=>{const v=!o.classList.contains('on');o.classList.toggle('on',v);rpc('tg_set',{p_on:v}).catch(x=>toast(errMsg(x)))};
  const f=$('#tgOff');if(f)f.onclick=async()=>{await rpc('tg_unlink').catch(()=>{});tgBox()};
}

/* ---------- onlayn shashka ---------- */
const CKTC=[['3 + 2','⚡'],['5 + 3','⏱'],['10 + 5','🕐'],['15 + 10','🐢']];
let ckTab='on',CKL={tc:1,rated:true};
async function ckTopHtml(){const {data}=await sb.from('profiles').select(PCOLS+',ck_rating,ck_games,ck_wins').gt('ck_games',0).eq('banned',false).order('ck_rating',{ascending:false}).limit(100);
  const d=data||[];return d.length?d.map((p,i)=>`<div class="li"${ME&&p.id===ME.id?' style="background:rgba(226,176,74,.08);border-radius:10px"':''}><span class="rkn">${i<3?['🥇','🥈','🥉'][i]:i+1}</span>${avHtml(p,'sm')}<div class="grow">${flag(p.country)} ${nmHtml(p)}<small>${p.ck_games} o'yin · ${p.ck_wins} g'alaba</small></div><span class="val">${p.ck_rating}</span></div>`).join(''):'<p class="mute" style="padding:10px">Hali reytingli shashka o\'yini o\'ynalmagan. Birinchi bo\'ling!</p>'}
async function ckStat(){const e=$('#ckStat');if(!e||!hasSrv)return;try{const [n,s]=await Promise.all([loadOnline(),rpc('ck_stats')]);
  e.innerHTML=`<div><b><i class="ldot"></i>${n??'–'}</b><small>onlayn</small></div><div><b>${s.active}</b><small>o'yin ketmoqda</small></div><div><b>${s.waiting}</b><small>raqib kutmoqda</small></div><div><b>${s.players}</b><small>shashkachi</small></div>`}catch(x){}
  const m=$('#ckMine');if(m&&ME){const {data}=await sb.from('profiles').select('ck_rating,ck_games,ck_wins').eq('id',ME.id).maybeSingle();if(data)m.innerHTML=`<span class="ckbadge">⛀ ${data.ck_rating}</span><small>${data.ck_games} o'yin · ${data.ck_wins} g'alaba</small>`}}
async function loadCheckers(q){
  if(q&&['on','bot','two','top'].includes(q))ckTab=q;
  $$('#ckTabs button').forEach(b=>{b.classList.toggle('on',b.dataset.t===ckTab);b.onclick=()=>{ckTab=b.dataset.t;loadCheckers()}});
  ckStat();const T=setInterval(()=>{if(!document.hidden&&curView==='checkers')ckStat()},10000);onLeave(()=>clearInterval(T));
  const R=$('#ckRoot');
  if(ckTab==='bot'||ckTab==='two'){window.SHX_CHECKERS.mount(R,{beep,toast,modal,mode:ckTab});return}
  if(ckTab==='top'){R.innerHTML='<div class="card list" id="ckTop"><p class="mute">Yuklanmoqda</p></div>';$('#ckTop').innerHTML=await ckTopHtml();return}
  if(!hasSrv){R.innerHTML='<p class="mute">Server ulanmagan.</p>';return}
  R.innerHTML=`<div class="cols"><div class="card ckplay">
    <div class="lab">Vaqt nazorati</div><div class="cktc" id="ckTc"></div><div class="lab">O'yin turi</div><div class="chips" id="ckRt"></div>
    <div class="stack"><button class="btn gold big ibtn ckgo" id="ckQuick"><span class="ckspin">⛀</span><span>Raqib topish</span></button><button class="btn line ibtn" id="ckLink"><svg><use href="#i-link"/></svg><span>Havola orqali do'st bilan</span></button></div></div>
    <div class="card"><h3 class="hic">⛀ <span>Ochiq o'yinlar</span></h3><div id="ckOpen"><p class="mute">Yuklanmoqda</p></div>
    <h3 class="hic" style="margin-top:16px"><svg><use href="#i-eye"/></svg><span>Hozir o'ynalayotganlar</span></h3><div id="ckLive"></div></div></div>`;
  const rc=()=>{const tcE=$('#ckTc');tcE.innerHTML=CKTC.map((x,i)=>`<button class="${CKL.tc===i?'on':''}" data-v="${i}"><i>${x[1]}</i><b>${x[0]}</b><small>${['Blits','Tezkor','Rapid','Klassik'][i]}</small></button>`).join('');[...tcE.children].forEach(b=>b.onclick=()=>{CKL.tc=+b.dataset.v;rc()});chips($('#ckRt'),[[true,'Reytingli'],[false,'Reytingsiz']],CKL.rated,v=>{CKL.rated=v;rc()})};rc();
  const act=async(path,body,btn)=>{if(needLogin())return;if(btn)btn.disabled=true;try{const g=await authApi(path,body);go('#/ck/'+g.id)}catch(e){toast(errMsg(e))}finally{if(btn)btn.disabled=false}};
  $('#ckQuick').onclick=e=>act('/ck/quick',{tc:CKL.tc,rated:CKL.rated},e.currentTarget);
  $('#ckLink').onclick=e=>act('/ck/create',{tc:CKL.tc,rated:CKL.rated,color:'r'},e.currentTarget);
  const lists=async()=>{if(curView!=='checkers'||ckTab!=='on')return;
    const since=new Date(Date.now()-30*60000).toISOString();
    const [{data:op},{data:lv}]=await Promise.all([sb.from('ck_games').select('*').eq('status','waiting').gt('created_at',since).order('created_at',{ascending:false}).limit(30),sb.from('ck_games').select('*').eq('status','active').order('updated_at',{ascending:false}).limit(20)]);
    const nm=await names([...(op||[]).map(g=>g.creator),...(lv||[]).flatMap(g=>[g.white,g.black])]);
    const ckR=async ids=>{ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return{};const {data}=await sb.from('profiles').select('id,ck_rating').in('id',ids);const m={};(data||[]).forEach(x=>m[x.id]=x.ck_rating);return m};
    const cr=await ckR(Object.keys(nm));const o=$('#ckOpen'),l=$('#ckLive');if(!o)return;
    o.innerHTML=(op||[]).length?op.map(g=>{const p=nm[g.creator]||{};const mine=ME&&g.creator===ME.id;return`<div class="ckrow">${avHtml(p,'sm')}<div class="grow">${nmHtml(p)}<small><span class="ckbadge sm">⛀ ${cr[g.creator]||1200}</span> ${CKTC[g.tc][1]} ${CKTC[g.tc][0]} · ${g.rated?'reytingli':'reytingsiz'}</small></div>${mine?`<a class="btn line sm" href="#/ck/${g.id}">Sizniki</a>`:`<button class="btn gold sm" data-j="${g.id}">O'ynash</button>`}</div>`}).join(''):'<p class="mute">Hozir ochiq o\'yin yo\'q. "Raqib topish" ni bosing, kimdir qo\'shilishini kutamiz.</p>';
    l.innerHTML=(lv||[]).length?'<div class="cklive">'+lv.map(g=>{const w=nm[g.white]||{},b=nm[g.black]||{};return`<a class="cklv" href="#/ck/${g.id}"><div class="${window.SHX_CHECKERS.boardCls()} ckmini8">${window.SHX_CHECKERS.boardHtml(g.board,{})}</div><div class="cklvn"><b>⚪ ${esc(w.username||'?')}</b><b>⚫ ${esc(b.username||'?')}</b><small>${CKTC[g.tc][0]} · ${g.moves.length} yurish</small></div><span class="tag live">JONLI</span></a>`}).join('')+'</div>':'<p class="mute">Hozir hech kim o\'ynamayapti.</p>';
    $$('#ckOpen [data-j]').forEach(b=>b.onclick=()=>act('/ck/join',{id:b.dataset.j},b))};
  lists();const T2=setInterval(()=>{if(!document.hidden)lists()},4000);onLeave(()=>clearInterval(T2));
}
let CKG=null;
async function openCk(id){
  const st={id,g:null,prefix:null,flip:false,names:{},cr:{},busy:false,lastN:-1};CKG=st;const CK=window.SHX_CHECKERS,T=CK._t;
  const fmt=ms=>{ms=Math.max(0,ms);const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  const left=g=>{if(g.status!=='active'||!g.last_move_at)return{w:g.wtime,b:g.btime};const el=Date.now()+skew-Date.parse(g.last_move_at);return g.turn===1?{w:g.wtime-el,b:g.btime}:{w:g.wtime,b:g.btime-el}};
  const mySide=()=>{const g=st.g;return ME&&g?(g.white===ME.id?1:g.black===ME.id?-1:0):0};
  const pbar=(uid,side)=>{const p=st.names[uid]||{};const g=st.g;const l=left(g);const t=side===1?l.w:l.b;const run=g.status==='active'&&g.turn===side&&g.last_move_at;
    const d=g.status==='finished'?(side===1?g.wdelta:g.bdelta):null;
    return`${avHtml(uid?p:null,'sm')}<div class="pi"><b>${uid?nmHtml(p):'<span class="mute">Raqib kutilmoqda…</span>'}</b><small>${side===1?'⚪ Oq':'⚫ Qora'} · ${st.cr[uid]||1200}${d?` <b style="color:${d>0?'var(--good)':'var(--bad)'}">${d>0?'+':''}${d}</b>`:''}</small></div><span class="clk${run?' run':''}${run&&t<20000?' low':''}" data-ckclk="${side}">${fmt(t)}</span>`};
  const draw=()=>{const g=st.g;if(!g||CKG!==st)return;const my=mySide();
    st.flip=(my===-1)!==!!st.flipX;const myTurn=g.status==='active'&&my&&g.turn===my;
    const ms=myTurn?T.moves(g.board,my):[];const hot=new Set(),from=new Set();
    ms.forEach(m=>{if(!st.prefix)from.add(m.path[0]);else if(m.path.slice(0,st.prefix.length).join()===st.prefix.join()&&m.path.length>st.prefix.length)hot.add(m.path[st.prefix.length])});
    const must=new Set(myTurn&&!st.prefix&&ms.length&&ms[0].caps.length?[...from]:[]);
    const B=$('#ckGB');B.className=CK.boardCls();B.innerHTML=CK.boardHtml(g.board,{flip:st.flip,hot,pth:st.prefix||[],last:g.lastSq||[],must,sel:st.prefix?st.prefix[0]:null});
    const topSide=st.flip?1:-1;$('#ckTopP').innerHTML=pbar(topSide===1?g.white:g.black,topSide);$('#ckBotP').innerHTML=pbar(topSide===1?g.black:g.white,-topSide);
    const who=g.turn===1?'Oq':'Qora';let S='',sub='';
    if(g.status==='waiting'){S='Raqib kutilmoqda…';sub=ME&&g.creator===ME.id?'Havolani do\'stingizga yuboring yoki kimdir qo\'shilishini kuting.':'Qo\'shilish tugmasini bosing.'}
    else if(g.status==='active'){S=myTurn?'Sizning navbatingiz':my?'Raqib o\'ylayapti…':who+' yuradi';sub=myTurn&&ms.length&&ms[0].caps.length?'Urish majburiy!':!g.last_move_at?'Oq birinchi yurishni 90 soniya ichida qilishi kerak.':''}
    else if(g.status==='finished'){const R={'1-0':'Oq yutdi','0-1':'Qora yutdi','1/2-1/2':'Durang'}[g.result];const RS={resign:'taslim bo\'ldi',timeout:'vaqt tugadi',nomoves:'yurish qolmadi',agreement:'kelishuv bilan',quiet:'30 yurish urishsiz'}[g.reason]||'';
      const won=my&&((g.result==='1-0'&&my===1)||(g.result==='0-1'&&my===-1));S=my?(g.result==='1/2-1/2'?'Durang':won?'🏆 Siz yutdingiz!':'Siz yutqazdingiz'):R;sub=R+(RS?' · '+RS:'')+(g.rated?'':' · reytingsiz')}
    else{S="O'yin bekor qilindi";sub=g.reason==='nostart'?'Birinchi yurish qilinmadi.':''}
    $('#ckGS').textContent=S;$('#ckGSub').textContent=sub;
    $('#ckDrawB').hidden=!(g.status==='active'&&my&&g.draw_by&&g.draw_by!==ME.id);
    const sh=$('#ckShare');sh.hidden=!(g.status==='waiting'&&ME&&g.creator===ME.id);if(!sh.hidden)$('#ckShareInp').value=location.origin+location.pathname+'#/ck/'+g.id;
    $('#ckGLog').innerHTML=g.moves.length?g.moves.map((m,i)=>(i%2===0?`<b>${i/2+1}.</b> `:'')+esc(m)).join(' '):'Hali yurish yo\'q';
    const c=$('#ckGCtl');c.innerHTML='';const mk=(t,fn,o)=>{const e=document.createElement('button');e.className='gb'+(o&&o.warn?' warn':'');e.innerHTML=t;e.onclick=fn;if(o&&o.dis)e.disabled=true;c.append(e)};
    if(g.status==='waiting'){if(ME&&g.creator===ME.id)mk('✖<span>Bekor qilish</span>',()=>act('/ck/resign'),{warn:true});else mk('⛀<span>Qo\'shilish</span>',()=>act('/ck/join'))}
    if(g.status==='active'&&my){mk('🏳<span>'+(g.moves.length<2?'Bekor qilish':'Taslim')+'</span>',()=>confirmBox('Taslim bo\'lish','Rostdan ham o\'yinni tugatasizmi?','Ha',()=>act('/ck/resign')),{warn:true});
      mk('½<span>Durang</span>',()=>{act('/ck/draw',{act:'offer'});toast('Durang taklif qilindi')},{dis:g.draw_by===ME.id||g.moves.length<4})}
    if(g.status==='finished'||g.status==='void'){mk('⛀<span>Yana o\'ynash</span>',async()=>{try{const n=await authApi('/ck/quick',{tc:g.tc,rated:g.rated});go('#/ck/'+n.id)}catch(e){toast(errMsg(e))}});mk('🏠<span>Shashka</span>',()=>go('#/checkers'))}
    mk('⇅<span>Aylantirish</span>',()=>{st.flipX=!st.flipX;draw()});mk('🎨<span>Doska</span>',()=>CK.lookPicker(modal,draw));
  };
  const apply=g=>{if(!g||CKG!==st)return;const prevN=st.g?st.g.moves.length:-1;const prevS=st.g&&st.g.status;
    let anim=null;g.lastSq=st.g&&st.g.lastSq;if(g.moves.length!==prevN){st.prefix=null;if(prevN>=0&&g.moves.length>prevN){const mv=g.moves[g.moves.length-1];beep(mv.includes(':')?'cap':'move');const sq=mv.split(/[-:]/).map(x=>(8-+x[1])*8+'abcdefgh'.indexOf(x[0]));g.lastSq=[sq[0],sq[sq.length-1]];if(g.moves.length===prevN+1)anim={path:sq,prev:st.g.board}}}
    st.g=g;const ids=[g.white,g.black].filter(x=>x&&!st.names[x]);
    if(prevS&&prevS!==g.status&&g.status==='finished')beep(mySide()&&((g.result==='1-0')===(mySide()===1))&&g.result!=='1/2-1/2'?'ok':'bad');
    if(ids.length||(prevS!==g.status)){names([g.white,g.black]).then(n=>{Object.assign(st.names,n)});sb.from('profiles').select('id,ck_rating').in('id',[g.white,g.black].filter(Boolean)).then(({data})=>{(data||[]).forEach(x=>st.cr[x.id]=x.ck_rating);draw()})}
    draw();if(anim)window.SHX_CHECKERS.animMove($('#ckGB'),anim.path,anim.prev)};
  const act=async(path,body)=>{if(needLogin())return;try{apply(await authApi(path,{id,...(body||{})}))}catch(e){toast(errMsg(e));load()}};
  const load=async()=>{const {data}=await sb.from('ck_games').select('*').eq('id',id).maybeSingle();if(CKG!==st)return;if(!data){$('#ckGS').textContent="O'yin topilmadi";return}apply(data)};
  $('#ckGB').onclick=e=>{const q=e.target.closest('[data-q]');const g=st.g;const my=mySide();if(!q||!g||st.busy||g.status!=='active'||g.turn!==my)return;const sq=+q.dataset.q;const ms=T.moves(g.board,my);
    const send=async m=>{st.busy=true;const nb=T.apply(g.board,m);const opt={...g,board:nb,turn:-my,moves:g.moves.concat(T.mtxt(m))};st.prefix=null;apply(opt);
      try{apply(await authApi('/ck/move',{id,path:m.path}))}catch(x){toast(errMsg(x));load()}finally{st.busy=false}};
    if(st.prefix){const nx=st.prefix.concat(sq);const mm=ms.filter(m=>m.path.slice(0,nx.length).join()===nx.join());
      if(mm.length){const full=mm.find(m=>m.path.length===nx.length);const ends=new Set(mm.map(m=>m.path[m.path.length-1]));if(full&&(mm.length===1||ends.size===1)){send(full);return}st.prefix=nx;draw();return}}
    if(ms.some(m=>m.path[0]===sq)){st.prefix=[sq];draw();return}
    st.prefix=null;draw();if(g.board[sq]&&T.side(g.board[sq])===my&&ms.length&&ms[0].caps.length)toast('Urish majburiy: boshqa dona bilan urishingiz kerak')};
  $('#ckDY').onclick=()=>act('/ck/draw',{act:'accept'});$('#ckDN').onclick=()=>act('/ck/draw',{act:'decline'});
  $('#ckShareCopy').onclick=()=>{const i=$('#ckShareInp');i.select();navigator.clipboard&&navigator.clipboard.writeText(i.value);toast('Nusxa olindi')};
  $('#ckGS').textContent='Yuklanmoqda…';$('#ckGB').innerHTML='';
  await syncSkew();await load();
  const P=setInterval(()=>{if(!document.hidden&&!st.busy)load()},1500);
  const C=setInterval(()=>{const g=st.g;if(!g||g.status!=='active')return;const l=left(g);$$('[data-ckclk]').forEach(e=>{const s=+e.dataset.ckclk;const t=s===1?l.w:l.b;e.textContent=fmt(t);e.classList.toggle('low',t<20000&&g.turn===s)});
    if(g.last_move_at&&(g.turn===1?l.w:l.b)<=0&&!st.flagged){st.flagged=true;authApi('/ck/flag',{id}).then(apply).catch(()=>{}).finally(()=>setTimeout(()=>st.flagged=false,3000))}},250);
  onLeave(()=>{clearInterval(P);clearInterval(C);if(CKG===st)CKG=null});
}

/* ---------- klublar ---------- */
let MYCLUB=null;
async function myClub(){if(!ME)return MYCLUB=null;const {data}=await sb.from('club_members').select('cid,role').eq('uid',ME.id).maybeSingle();return MYCLUB=data||null}
async function loadClubs(){
  const L=$('#clubList');L.innerHTML='<p class="mute">Yuklanmoqda</p>';
  let cl=[];try{cl=await rpc('club_list')}catch(e){L.innerHTML=`<p class="err">${esc(errMsg(e))}</p>`;return}
  const mc=await myClub();const mine=mc&&cl.find(c=>c.id===mc.cid);
  $('#myClub').innerHTML=mine?`<a class="clhero" href="#/club/${mine.id}">${avHtml({avatar:mine.emblem},'lg')}<div class="grow"><small class="mute">Mening klubim</small><b>${esc(mine.name)} <span class="ctag">${esc(mine.tag)}</span></b><small class="mute">${mine.members} a'zo · kuch ${mine.power}</small></div><span class="btn gold sm">Ochish</span></a>`
    :`<div class="clhero"><span style="font-size:40px">🛡️</span><div class="grow"><b>O'z klubingizni oching</b><small class="mute">Do'stlaringizni yig'ing, klub chatida gaplashing va jamoaviy turnirlarda birga o'ynang. Ochish narxi: 100 tanga.</small></div>${ME?'<button class="btn gold sm" id="clNew">Klub ochish</button>':'<a class="btn gold sm" href="#/login">Kirish</a>'}</div>`;
  const nb=$('#clNew');if(nb)nb.onclick=clubCreateModal;
  const draw=()=>{const q=($('#clQ').value||'').trim().toLowerCase();const f=cl.filter(c=>!q||c.name.toLowerCase().includes(q)||c.tag.toLowerCase().includes(q));
    L.innerHTML=f.length?f.map((c,i)=>`<a class="clc" href="#/club/${c.id}">${avHtml({avatar:c.emblem},'lg')}<div class="grow"><b>${esc(c.name)} <span class="ctag">${esc(c.tag)}</span></b><small class="mute">${esc(c.descr||'')}</small><div class="clm"><span>👥 ${c.members}/50</span><span>⚡ ${c.power}</span><span>🏆 ${c.pts}</span></div></div></a>`).join(''):'<p class="mute">Klub topilmadi.</p>'};
  $('#clQ').oninput=draw;draw();
}
function emblemPick(sel){return `<div class="empick">${Object.keys(AVC).filter(k=>/^a\d+$/.test(k)).map(k=>`<button type="button" data-em="${k}" class="${k===sel?'on':''}">${avHtml({avatar:k},'')}</button>`).join('')}</div>`}
function clubCreateModal(){
  modal(`<h3>Klub ochish</h3><form id="clF" class="stack"><label class="f">Klub nomi<input id="clN" maxlength="30" required placeholder="Masalan: Toshkent Sherlari"></label>
    <label class="f">Teg (2-5 harf)<input id="clT" maxlength="5" required placeholder="TSH" style="text-transform:uppercase"></label>
    <div class="f">Gerb${emblemPick('a1')}</div><label class="f">Klub haqida<textarea id="clD" maxlength="300" rows="2"></textarea></label>
    <p class="mute" style="margin:0">Narxi: 100 tanga. Sizda ${ME.coins} tanga bor.</p><p class="err" id="clE"></p><button class="btn gold">Ochish</button></form>`,b=>{
    let em='a1';b.querySelectorAll('[data-em]').forEach(x=>x.onclick=()=>{em=x.dataset.em;b.querySelectorAll('[data-em]').forEach(y=>y.classList.toggle('on',y===x))});
    b.querySelector('#clF').onsubmit=async e=>{e.preventDefault();try{const id=await rpc('club_create',{p_name:$('#clN').value,p_tag:$('#clT').value,p_emblem:em,p_descr:$('#clD').value});ME.coins-=100;renderTop();$('#modal').hidden=true;toast('Klub ochildi!');go('#/club/'+id)}catch(x){$('#clE').textContent=errMsg(x)}}})
}
async function loadClub(id){
  const B=$('#clubBox');B.innerHTML='<p class="mute">Yuklanmoqda</p>';
  const draw=async()=>{
    const [{data:c},{data:ms},mc]=await Promise.all([sb.from('clubs').select('*').eq('id',id).maybeSingle(),sb.from('club_members').select('uid,role,joined_at').eq('cid',id),myClub()]);
    if(curView!=='club')return;if(!c){B.innerHTML='<div class="card"><p>Klub topilmadi.</p><a href="#/clubs">Klublar →</a></div>';return}
    const nm=await names((ms||[]).map(m=>m.uid));const mem=(ms||[]).filter(m=>nm[m.uid]).sort((a,b)=>(b.role==='owner')-(a.role==='owner')||nm[b.uid].rating-nm[a.uid].rating);
    const inC=mc&&mc.cid===id,owner=inC&&mc.role==='owner',isA=ME&&ME.is_admin;
    const top5=mem.map(m=>nm[m.uid].rating).sort((a,b)=>b-a).slice(0,5),power=top5.length?Math.round(top5.reduce((a,b)=>a+b,0)/top5.length):0;
    const act=!ME?'<a class="btn gold sm" href="#/login">Qo\'shilish uchun kiring</a>':inC?`${owner?'<button class="btn line sm" id="clEdit">Tahrirlash</button>':''}<button class="btn line sm" id="clLeave">Klubdan chiqish</button>`:mc?'<span class="mute">Siz boshqa klubdasiz</span>':'<button class="btn gold sm" id="clJoin">Qo\'shilish</button>';
    B.innerHTML=`<div class="phead">${avHtml({avatar:c.emblem},'xl')}<h1>${esc(c.name)} <span class="ctag big">${esc(c.tag)}</span></h1>${c.descr?`<p style="margin:4px 0;max-width:46ch">${esc(c.descr)}</p>`:''}
      <div class="stats3"><div><b class="elo">${mem.length}</b><small>a'zo</small></div><div><b style="color:var(--gold2)">${power}</b><small>kuch</small></div><div><b>${new Date(c.created_at).toLocaleDateString([],{day:'numeric',month:'short'})}</b><small>ochilgan</small></div></div>
      <div class="row" style="justify-content:center;margin-top:8px">${act}${isA?'<button class="btn red sm" id="clDel">O\'chirish (admin)</button>':''}</div></div>
      ${inC?`<h2 class="sec">Klub chati</h2><div class="card clchat"><div id="clMsgs" class="clmsgs"><p class="mute">Yuklanmoqda</p></div><form id="clSay" class="row"><input id="clIn" maxlength="500" placeholder="Xabar yozing" autocomplete="off" style="flex:1"><button class="btn gold sm">Yuborish</button></form></div>`:''}
      <h2 class="sec">A'zolar</h2><div class="card list">${mem.map((m,i)=>{const p=nm[m.uid];return`<div class="li"><span class="rkn">${i+1}</span>${avHtml(p,'sm')}<div class="grow">${flag(p.country)} ${nmHtml(p)} ${m.role==='owner'?'<span class="tag gold">sardor</span>':''}<small>${isOn(p)?'onlayn':ago(p.last_seen)}</small></div><span class="val">${p.rating}</span>${(owner||isA)&&m.role!=='owner'?`<button class="btn line sm" data-kick="${m.uid}">Chiqarish</button>`:''}${ME&&m.uid!==ME.id&&isOn(p)?`<a class="btn line sm" href="#/chat/${encodeURIComponent(p.username)}">Xabar</a>`:''}</div>`}).join('')}</div>`;
    const on=(s,f)=>{const e=$(s);if(e)e.onclick=f};
    on('#clJoin',async()=>{try{await rpc('club_join',{p_cid:id});toast('Klubga qo\'shildingiz');draw()}catch(e){toast(errMsg(e))}});
    on('#clLeave',()=>confirmBox('Klubdan chiqish',owner?'Siz sardorsiz: sardorlik eng eski a\'zoga o\'tadi. Agar yolg\'iz bo\'lsangiz klub o\'chadi.':'Rostdan chiqasizmi?','Chiqish',async()=>{try{await rpc('club_leave');go('#/clubs')}catch(e){toast(errMsg(e))}}));
    on('#clDel',()=>confirmBox('Klubni o\'chirish','Klub va uning chati butunlay o\'chadi.','O\'chirish',async()=>{try{await rpc('admin_club_delete',{p_cid:id});go('#/clubs')}catch(e){toast(errMsg(e))}}));
    on('#clEdit',()=>modal(`<h3>Klubni tahrirlash</h3><div class="stack"><div class="f">Gerb${emblemPick(c.emblem)}</div><label class="f">Klub haqida<textarea id="ceD" maxlength="300" rows="3">${esc(c.descr)}</textarea></label><button class="btn gold" id="ceS">Saqlash</button></div>`,b=>{let em=c.emblem;b.querySelectorAll('[data-em]').forEach(x=>x.onclick=()=>{em=x.dataset.em;b.querySelectorAll('[data-em]').forEach(y=>y.classList.toggle('on',y===x))});
      b.querySelector('#ceS').onclick=async()=>{try{await rpc('club_edit',{p_descr:$('#ceD').value,p_emblem:em});$('#modal').hidden=true;draw()}catch(e){toast(errMsg(e))}}}));
    $$('#clubBox [data-kick]').forEach(b=>b.onclick=()=>confirmBox('A\'zoni chiqarish','Bu o\'yinchi klubdan chiqariladi.','Chiqarish',async()=>{try{await rpc('club_kick',{p_uid:b.dataset.kick});draw()}catch(e){toast(errMsg(e))}}));
    if(inC){const f=$('#clSay');f.onsubmit=async e=>{e.preventDefault();const i=$('#clIn'),v=i.value.trim();if(!v)return;i.value='';try{await rpc('club_say',{p_body:v});loadMsgs()}catch(x){toast(errMsg(x))}};loadMsgs()}
  };
  const loadMsgs=async()=>{const box=$('#clMsgs');if(!box)return;const {data}=await sb.from('club_msgs').select('id,uid,body,at').eq('cid',id).order('id',{ascending:false}).limit(60);
    const d=(data||[]).reverse();const nm=await names(d.map(m=>m.uid));const atB=box.scrollHeight-box.scrollTop-box.clientHeight<40;
    box.innerHTML=d.length?d.map(m=>{const p=nm[m.uid]||{};const me=ME&&m.uid===ME.id;return`<div class="cb ${me?'me':''}">${me?'':avHtml(p,'sm')}<div class="cbb">${me?'':`<b>${esc(p.username||'?')}</b>`}<span>${esc(m.body)}</span><small>${new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></div></div>`}).join(''):'<p class="mute">Hali xabar yo\'q. Birinchi bo\'lib yozing!</p>';
    if(atB||!box.dataset.s){box.scrollTop=box.scrollHeight;box.dataset.s=1}};
  await draw();const T=setInterval(()=>{if(!document.hidden)loadMsgs()},5000);onLeave(()=>clearInterval(T));
}

/* ---------- darslar ---------- */
const lesProg=()=>LS.get('les')||{};
function lesSave(id,n){const p=lesProg();if((p[id]||0)<n){p[id]=n;LS.set('les',p)}}
async function loadLearn(){
  let srv=new Set();if(ME){try{const {data}=await sb.from('lesson_done').select('lid');(data||[]).forEach(x=>srv.add(x.lid))}catch(e){}}
  const pr=lesProg();
  $('#lesList').innerHTML=LES.map((l,i)=>{const n=l.steps.length,d=srv.has(l.id)?n:Math.min(pr[l.id]||0,n),pct=Math.round(d/n*100);
    return `<a class="lesc${d>=n?' done':''}" href="#/learn/${l.id}"><span class="lic">${l.ic}</span><div class="grow"><small class="mute">${i+1}-dars · ${n} qadam</small><b>${esc(l.title)}</b><small class="mute">${esc(l.sub)}</small><div class="bar"><i style="width:${pct}%"></i></div></div><span class="lst">${d>=n?'✓':pct?pct+'%':'▶'}</span></a>`}).join('');
}
function openLesson(id,idx){
  const l=LES.find(x=>x.id===id);if(!l){go('#/learn');return}
  if(idx==null||isNaN(idx)){const d=lesProg()[id]||0;idx=d>=l.steps.length?0:d}
  idx=Math.max(0,Math.min(idx,l.steps.length-1));const st=l.steps[idx];
  GS=newGS('puzzle');GS.lesson={l,idx,st};GS.pz={id:'les-'+id+'-'+idx,title:l.title,fen:st.fen,sol:st.sol||[],lv:0};GS.start=st.fen;GS.chess=new Chess(st.fen);
  GS.me=st.sol?GS.chess.turn():'w';GS.step=0;GS.pzOk=false;GS.fails=0;
  if(!st.sol){GS.over=true;GS.pzOk=true;lesSave(id,idx+1);if(idx+1>=l.steps.length)lessonFinish(l)}
  setupBoard();render();
}
function lessonNext(){const L=GS.lesson;if(!L)return;if(L.idx+1<L.l.steps.length)go(`#/learn/${L.l.id}/${L.idx+1}`);else go('#/learn')}
async function lessonFinish(l){
  if(!ME){toast('Dars tugadi! Tanga olish uchun hisobga kiring.');return}
  try{const g=await rpc('lesson_done',{p_lid:l.id});if(g>0){ME.coins+=g;renderTop();toast(`Dars tugadi! +${g} tanga`);beep('ok')}}catch(e){}
}
function renderLesson(){
  const c=$('#lesCard');if(!c)return;const L=GS&&GS.kind==='puzzle'&&GS.lesson;c.hidden=!L;if(!L)return;
  const n=L.l.steps.length,last=L.idx+1>=n;
  c.innerHTML=`<div class="lh"><span>${L.l.ic} ${esc(L.l.title)}</span><span class="mute">${L.idx+1} / ${n}</span></div><div class="ldots">${L.l.steps.map((_,i)=>`<i class="${i<L.idx?'d':i===L.idx?'c':''}"></i>`).join('')}</div>
    <p>${esc(L.st.t)}</p>${GS.over?`<button class="btn gold sm" id="lesNext">${last?"Darslarga qaytish":"Keyingi qadam →"}</button>`:GS.pzMsg?`<small class="${/^Noto/.test(GS.pzMsg)?'err':'ok'}">${esc(GS.pzMsg)}</small>`:''}`;
  const b=$('#lesNext');if(b)b.onclick=lessonNext;
}
function puzzleMove(m){
  const my=GS,exp=my.pz.sol[my.step];
  const okMove=(m.from+m.to===exp.slice(0,4)&&(exp.length<5||m.promotion===exp[4]))||my.chess.in_checkmate();
  if(my.rush){const r=my.rush;if(r.done)return;
    if(!okMove){r.strikes++;beep('bad');my.busy=true;render();setTimeout(()=>{if(my!==GS)return;if(r.strikes>=3)rushEnd('3 ta xato');else rushNext()},450);return}
    my.step++;if(my.chess.in_checkmate()||my.step>=my.pz.sol.length){r.score++;beep('ok');my.busy=true;render();setTimeout(()=>{if(my===GS)rushNext()},350);return}
    my.busy=true;render();setTimeout(()=>{if(my!==GS)return;const x=my.chess.move(U(my.pz.sol[my.step]));my.step++;beep(x&&x.captured?'cap':'move');my.busy=false;render()},350);return}
  if(!okMove){my.fails++;beep('bad');my.pzMsg="Noto'g'ri, yana urinib ko'ring";my.pzSub='Ko\'rsatma tugmasi yordam beradi.';my.busy=true;render();
    setTimeout(()=>{if(my!==GS)return;my.chess.undo();my.busy=false;render()},650);return}
  my.step++;
  if(my.chess.in_checkmate()||my.step>=my.pz.sol.length){puzzleSolved();return}
  my.pzMsg='Yaxshi! Davom eting';my.pzSub='';my.busy=true;render();
  setTimeout(()=>{if(my!==GS)return;const r=my.chess.move(U(my.pz.sol[my.step]));my.step++;beep(r&&r.captured?'cap':'move');my.busy=false;render()},500);
}
async function puzzleSolved(){
  const my=GS;my.over=true;my.pzOk=true;beep('ok');
  if(my.lesson){const L=my.lesson;my.pzMsg="To'g'ri! Barakalla.";lesSave(L.l.id,L.idx+1);render();if(L.idx+1>=L.l.steps.length)lessonFinish(L.l);return}
  const clean=!my.fails&&!my.hinted;const d=pzDone();d.add(my.pz.id);LS.set('pz',[...d]);
  my.pzMsg=clean?'Birinchi urinishda topdingiz!':'Keyingi safar ko\'rsatmasiz urinib ko\'ring.';render();
  if(ME&&clean){try{const g=await rpc('puzzle_solved',{p_pid:my.pz.id,p_level:my.pz.lv});if(g>0){ME.coins+=g;ME.puzzles++;renderTop();toast(`+${g} tanga`)}}catch(e){}}
  else if(ME&&!clean)toast("Tanga faqat ko'rsatmasiz va xatosiz yechilganda beriladi");
}
function showSolution(){
  const my=GS;my.over=true;my.pzOk=false;my.fails++;let i=my.step;
  const stepf=()=>{if(my!==GS||i>=my.pz.sol.length){render();return}my.chess.move(U(my.pz.sol[i]));i++;beep('move');render();setTimeout(stepf,700)};
  my.pzMsg='Yechim: '+pvSan(my.chess.fen(),my.pz.sol.slice(my.step),9).join(' ');stepf();
}
function nextPuzzle(){const cur=GS&&GS.pz;const done=pzDone();let pool=PZ.filter(p=>!done.has(p.id)&&(!cur||p.lv===(cur.lv||1)));if(!pool.length)pool=PZ.filter(p=>!done.has(p.id));if(!pool.length)pool=PZ;const n=pool[Math.floor(Math.random()*pool.length)];go('#/pz/'+n.id)}

/* ---------- o'yin tahlili ---------- */
async function runAnalysis(){
  const my=GS;if(!my)return;if(my.kind==='live'&&!(ME&&ME.is_admin))return;const hs=my.chess.history();if(!hs.length){toast("Tahlil uchun yurish yo'q");return}
  my.ana={ev:[],best:[],cls:[],running:true,done:0};render();
  const c=new Chess(my.start||undefined);const fens=[c.fen()];hs.forEach(s=>{c.move(s);fens.push(c.fen())});
  for(let i=0;i<fens.length;i++){
    if(my!==GS)return;
    const g=new Chess(fens[i]);let ev;
    if(g.in_checkmate())ev=g.turn()==='w'?-10000:10000;else if(g.game_over())ev=0;
    else{const an=await analyze(fens[i],{multipv:1,skill:20,t:160});const l=an.lines[0];my.ana.best[i]=an.best;
      const v=l?(l.mate!=null?(l.mate>0?10000-l.mate*10:-10000-l.mate*10):l.cp):0;ev=g.turn()==='w'?v:-v}
    my.ana.ev[i]=ev;my.ana.done=i+1;
    if(i>0){const mover=(fens[i-1].split(' ')[1]),cl=x=>Math.max(-1500,Math.min(1500,x));const loss=mover==='w'?cl(my.ana.ev[i-1])-cl(ev):cl(ev)-cl(my.ana.ev[i-1]);my.ana.cls[i-1]=loss>=300?'??':loss>=120?'?':''}
    if(i%3===0||i===fens.length-1)render();
  }
  my.ana.running=false;render();
}
function renderAna(){
  const a=GS&&GS.ana,card=$('#anaCard');if(!a){card.hidden=true;return}card.hidden=false;
  const n=GS.chess.history().length,cl=x=>Math.max(-800,Math.min(800,x));
  const W=300,H=100,X=i=>i/(Math.max(1,n))*W,Y=v=>H/2-cl(v)/800*(H/2-4);
  const pts=a.ev.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1));
  const stat=c=>{const off=GS.start&&GS.start.split(' ')[1]==='b'?1:0;let L=0,cnt=0,b=0,m=0;for(let i=0;i<a.cls.length;i++){if(((i+off)%2===0)!==(c==='w'))continue;const lo=c==='w'?a.ev[i]-a.ev[i+1]:a.ev[i+1]-a.ev[i];if(isNaN(lo))continue;L+=100*Math.exp(-Math.max(0,Math.min(1500,lo))/280);cnt++;if(a.cls[i]==='??')b++;else if(a.cls[i]==='?')m++}return{acc:cnt?Math.round(L/cnt):0,b,m}};
  const w=stat('w'),bl=stat('b');const cur=GS.view==null?n:GS.view;
  $('#anaBox').innerHTML=`${a.running?`<p class="mute think">Tahlil qilinmoqda ${a.done}/${n+1}</p>`:''}
    <svg class="evg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" id="evg"><rect width="${W}" height="${H/2}" fill="#2a2f3a"/><rect y="${H/2}" width="${W}" height="${H/2}" fill="#11141b"/>
    ${pts.length>1?`<polygon points="0,${H/2} ${pts.join(' ')} ${X(a.ev.length-1)},${H/2}" fill="#e8e3d6" opacity=".9"/>`:''}
    <line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" stroke="#e2b04a" stroke-width=".6" opacity=".6"/><line x1="${X(cur)}" x2="${X(cur)}" y1="0" y2="${H}" stroke="#e2b04a" stroke-width="1.5"/></svg>
    <div class="acc"><div><b>${w.acc}%</b>Oq aniqligi<br><small class="mute">${w.b} qo'pol, ${w.m} xato</small></div><div><b>${bl.acc}%</b>Qora aniqligi<br><small class="mute">${bl.b} qo'pol, ${bl.m} xato</small></div></div>
    <p class="mute" style="margin:0">Grafikni yoki yurishni bosing. Yashil strelka shu holatdagi eng yaxshi yurishni ko'rsatadi. ?? qo'pol xato, ? xato.</p>`;
  $('#evg').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();const i=Math.round((e.clientX-r.left)/r.width*n);GS.view=i>=n?null:Math.max(0,i);render()};
}

/* ---------- admin panel ---------- */
let admTab='dash';
$$('#admTabs button').forEach(b=>b.onclick=()=>{admTab=b.dataset.a;loadAdmin(admTab)});
function pwModal(uid,uname){const adm=!!uid;
  modal(`<h3>${adm?'Parolni yangilash: '+esc(uname):"Parolni o'zgartirish"}</h3><div class="stack">${adm?'<p class="mute">Yangi parolni o\'yinchiga ayting. U barcha qurilmalardan chiqariladi.</p>':'<input id="pwOld" type="password" autocomplete="current-password" placeholder="Eski parol (bo\'lmasa bo\'sh qoldiring)">'}<input id="pwNew" type="text" autocomplete="new-password" placeholder="Yangi parol (kamida 6 belgi)"><span class="mute" id="pwErr" style="color:var(--bad)"></span><button class="btn gold" id="pwOk">Saqlash</button><button class="btn line" data-close>Bekor qilish</button></div>`,b=>{
    b.querySelector('#pwOk').onclick=async()=>{const pw=b.querySelector('#pwNew').value;if(pw.length<6){b.querySelector('#pwErr').textContent='Parol kamida 6 belgi';return}
      try{await authApi(adm?'/admin/password':'/password',adm?{user_id:uid,password:pw}:{old:b.querySelector('#pwOld').value,password:pw});$('#modal').hidden=true;toast(adm?'Parol yangilandi: '+pw:'Parol saqlandi');if(!adm)loadSettings()}catch(e){b.querySelector('#pwErr').textContent=e.message}}})}
async function admDo(fn,args,msg){try{const r=await rpc(fn,args);toast(msg||'Bajarildi');return r}catch(e){toast(errMsg(e));throw e}}
function bars(data,key,cls){const mx=Math.max(1,...data.map(d=>d[key]));return`<div class="bars ${cls||''}">${data.map(d=>`<div title="${d.d}: ${d[key]}"><span>${d[key]||''}</span><i style="height:${Math.round(d[key]/mx*100)}%"></i><span>${d.d.slice(3)}</span></div>`).join('')}</div>`}
async function loadAdmin(tab){
  admTab=tab||admTab;$$('#admTabs button').forEach(b=>b.classList.toggle('on',b.dataset.a===admTab));
  const B=$('#admBox');B.innerHTML='<p class="mute">Yuklanmoqda</p>';
  try{await({dash:admDash,flags:admFlags,users:admUsers,games:admGames,tours:admTours,ann:admAnn,msg:admMsg}[admTab])(B)}catch(e){B.innerHTML=`<p class="err">${esc(errMsg(e))}</p>`}
}
const FLK={farm:["Bir raqibdan ko'p yutish",'Ikki akkaunt (ko\'pincha ikki telefon) bir-biriga qarshi o\'ynab, biri ataylab yutqazayotgan bo\'lishi mumkin.'],
  sandbag:["Ataylab tez yutqazish",'O\'yinchi bir necha marta juda erta taslim bo\'lgan yoki vaqtini tugatgan. Boshqa akkauntga reyting "berayotgan" bo\'lishi mumkin.'],
  sameip:["Bir xil tarmoq/qurilma",'Yutgan va yutqazgan bir xil IP manzildan kirgan. Bir uydagi aka-uka ham bo\'lishi mumkin, o\'yinlarini ko\'rib chiqing.'],
  newacc:["Yangi akkauntni yutish",'Endigina ochilgan akkauntni yutgan. Reyting uchun maxsus ochilgan akkaunt bo\'lishi mumkin.'],
  spike:["Keskin reyting o'sishi",'24 soat ichida reyting juda tez ko\'tarilgan. O\'yinlarini Tahlil bilan tekshirib ko\'ring.']};
let flStat='new';
async function admFlags(B){
  const L=await rpc('admin_flags',{p_status:flStat});
  const seg=[['new','Yangi'],['warned','Ogohlantirilgan'],['banned','Bloklangan'],['dismissed','Yopilgan']];
  B.innerHTML=`<div class="seg" id="flSeg" style="margin-bottom:12px">${seg.map(([k,n])=>`<button data-s="${k}" class="${k===flStat?'on':''}">${n}</button>`).join('')}</div>
   <p class="mute" style="margin:0 0 10px;font-size:13px">Tizim har bir reytingli o'yindan keyin avtomatik tekshiradi: bir raqibdan ko'p yutish, ataylab tez yutqazish, bir xil tarmoq, yangi akkaunt va keskin o'sish. Yangi holat chiqsa, sizga shu yerda va qalqon belgisida xabar keladi.</p>
   ${L.length?L.map(f=>{const k=FLK[f.kind]||[f.kind,''];return`<div class="ucard flc"><div class="row" style="justify-content:space-between;gap:8px"><b>${esc(f.username)}</b><span class="tag ${f.kind==='farm'||f.kind==='sameip'?'ban':'gold'}">${esc(k[0])}</span></div>
     <div style="font-size:14px">${esc(f.detail)}${f.other_name?` · raqib: <a href="#/u/${encodeURIComponent(f.other_name)}">${esc(f.other_name)}</a>`:''}</div>
     <div class="mute" style="font-size:12px">${esc(k[1])}</div>
     <div class="mute" style="font-size:12px">Reyting ${f.rating} · ${f.pgames} o'yin · ro'yxat: ${new Date(f.joined).toLocaleDateString()} · takror: ${f.hits} · avvalgi ogohlantirishlar: ${f.warns} · oxirgi: ${ago(f.updated_at)}</div>
     <div class="row" style="flex-wrap:wrap;gap:6px">${(f.games||[]).slice(-6).map((g,i)=>`<a class="btn line sm" href="#/g/${g}?ana">O'yin ${i+1}</a>`).join('')}</div>
     <div class="ua"><button class="btn gold sm" data-fw="${f.id}">Ogohlantirish</button><button class="btn line sm" data-fv="${f.id}">Reytingni qaytarish</button><button class="btn red sm" data-fb="${f.id}">Bloklash</button>${f.status==='new'?`<button class="btn line sm" data-fd="${f.id}">Shubha yo'q</button>`:`<button class="btn line sm" data-fn="${f.id}">Qayta ochish</button>`}<a class="btn line sm" href="#/chat/${encodeURIComponent(f.username)}">Xabar</a></div></div>`}).join(''):'<p class="mute">Bu bo\'limda hozircha hech narsa yo\'q.</p>'}`;
  $$('#flSeg button').forEach(b=>b.onclick=()=>{flStat=b.dataset.s;admFlags(B)});
  const F=id=>L.find(x=>String(x.id)===String(id));const re=()=>{heartbeat();admFlags(B)};
  $$('#admBox [data-fw]').forEach(b=>b.onclick=()=>{const f=F(b.dataset.fw),k=FLK[f.kind]||[f.kind];
    const txt=`Hurmatli ${f.username}! Tizim o'yinlaringizda qoidabuzarlikka o'xshash holatni aniqladi: ${k[0].toLowerCase()} (${f.detail}). Reytingni sun'iy ko'tarish yoki ataylab yutqazib berish taqiqlanadi. Takrorlansa, reytingingiz qaytariladi va akkaunt bloklanadi.`;
    modal(`<h3>Ogohlantirish: ${esc(f.username)}</h3><p class="mute" style="font-size:13px">O'yinchi saytga kirganda shu matn qizil oynada chiqadi va "Tushundim" ni bosmaguncha yopilmaydi.</p><textarea id="wTx" rows="6" maxlength="500">${esc(txt)}</textarea><div class="stack" style="margin-top:10px"><button class="btn gold" id="wSend">Yuborish</button><button class="btn line" data-close>Bekor qilish</button></div>`,m=>{
      m.querySelector('#wSend').onclick=async()=>{try{await admDo('admin_warn',{p_uid:f.uid,p_body:m.querySelector('#wTx').value,p_flag:f.id},'Ogohlantirish yuborildi');$('#modal').hidden=true;re()}catch(e){}}})});
  $$('#admBox [data-fv]').forEach(b=>b.onclick=()=>confirmBox('Reytingni qaytarish',"Shu holatdagi o'yinlar bekor qilinadi va ikkala o'yinchining reyting o'zgarishlari qaytariladi.",'Qaytarish',async()=>{try{const n=await rpc('admin_void_flag',{p_id:+b.dataset.fv});toast(`${n} ta o'yin bekor qilindi`);re()}catch(e){toast(errMsg(e))}}));
  $$('#admBox [data-fb]').forEach(b=>b.onclick=()=>{const f=F(b.dataset.fb);confirmBox('Bloklash',`${f.username} o'ynay olmaydi, faol o'yinlari bekor qilinadi.`,'Bloklash',async()=>{try{await rpc('admin_set_banned',{p_uid:f.uid,p_banned:true});await rpc('admin_flag_set',{p_id:f.id,p_status:'banned'});toast('Bloklandi');re()}catch(e){toast(errMsg(e))}})});
  $$('#admBox [data-fd]').forEach(b=>b.onclick=()=>admDo('admin_flag_set',{p_id:+b.dataset.fd,p_status:'dismissed'},'Yopildi').then(re,()=>{}));
  $$('#admBox [data-fn]').forEach(b=>b.onclick=()=>admDo('admin_flag_set',{p_id:+b.dataset.fn,p_status:'new'},'Qayta ochildi').then(re,()=>{}));
}
async function admDash(B){
  const [st,se,{data:top}]=await Promise.all([rpc('admin_stats'),rpc('admin_series',{p_days:14}),sb.from('profiles').select(PCOLS).eq('banned',false).order('rating',{ascending:false}).limit(5)]);
  const K=[['Foydalanuvchilar',st.users],['Hozir onlayn',st.online,'g'],['Bugun yangi',st.new_users_24h],["Jami o'yin",st.games],["Bugungi o'yinlar",st.games_24h],["Hozir o'ynalmoqda",st.active],['Kutayotgan',st.waiting],['Shikoyatlar',st.reported],['Bloklangan',st.banned],['Faol turnirlar',st.tournaments],['Yechilgan masalalar',st.puzzles],['Xabarlar',st.messages],["Jami tanga",st.coins,'g']];
  const S=se||[];
  B.innerHTML=`<div class="kpis">${K.map(k=>`<div class="kpi ${k[2]||''}"><b>${k[1]}</b><small>${k[0]}</small></div>`).join('')}</div>
    ${st.reported?`<a class="banner warn" href="#/admin?games" style="display:block;text-decoration:none">${st.reported} ta shikoyat ko'rib chiqishni kutmoqda →</a>`:''}
    <div class="g2"><div class="card"><h3>Yangi foydalanuvchilar (14 kun)</h3>${bars(S,'users')}</div><div class="card"><h3>Tugagan o'yinlar (14 kun)</h3>${bars(S,'games','b2')}</div></div>
    <div class="g2" style="margin-top:10px"><div class="card"><h3>Faol o'yinchilar (14 kun)</h3>${bars(S,'active')}</div>
    <div class="card list"><h3>Top 5</h3>${(top||[]).map((p,i)=>`<div class="li"><span class="rkn">${i+1}</span>${avHtml(p,'sm')}<div class="grow">${nmHtml(p)}</div><span class="val">${p.rating}</span></div>`).join('')}</div></div>`;
}
async function admUsers(B){
  B.innerHTML=`<form class="row" id="auF" style="margin-bottom:10px"><input id="auQ" placeholder="Ism bo'yicha qidirish" style="flex:1;width:auto"><select id="auS" style="width:auto"><option value="created_at">Yangilari</option><option value="rating">Reyting</option><option value="last_seen">Oxirgi kirgan</option><option value="coins">Tangalar</option></select><button class="btn gold">Qidirish</button></form><div id="auL"></div>`;
  const run=async()=>{
    const q=$('#auQ').value.trim().replace(/[%*,()]/g,'');let r=sb.from('profiles').select('*').order($('#auS').value,{ascending:false}).limit(60);if(q)r=r.ilike('username','%'+q+'%');
    const {data}=await r;
    $('#auL').innerHTML=(data||[]).map(p=>`<div class="ucard"><div class="uh">${avHtml(p,'sm')}<div style="flex:1">${flag(p.country)} ${nmHtml(p)} ${p.is_admin?'<span class="tag adm">admin</span>':''} ${p.banned?'<span class="tag ban">bloklangan</span>':''} ${p.vip?'<span class="tag gold">VIP</span>':''}<div class="mute" style="font-size:12px">${p.rating} reyting · ${p.games} o'yin · ${p.coins} tanga · ${p.puzzles} masala · ${isOn(p)?'onlayn':ago(p.last_seen)} · ro'yxat: ${new Date(p.created_at).toLocaleDateString()}</div></div></div>
      <div class="ua"><input type="number" value="${p.rating}" min="100" max="4000" data-r="${p.id}" aria-label="Reyting"><button class="btn line sm" data-sr="${p.id}">Reyting</button>
      <input type="number" value="100" data-c="${p.id}" aria-label="Tanga"><button class="btn line sm" data-gc="${p.id}">+ Tanga</button>
      <button class="btn ${p.banned?'line':'red'} sm" data-ban="${p.id}" data-v="${!p.banned}">${p.banned?'Blokdan chiqarish':'Bloklash'}</button>
      <button class="btn line sm" data-vip="${p.id}" data-v="${!p.vip}">${p.vip?'VIPni olish':'VIP berish'}</button>
      <button class="btn line sm" data-adm="${p.id}" data-v="${!p.is_admin}">${p.is_admin?'Adminlikni olish':'Admin qilish'}</button>
      <button class="btn line sm" data-pw="${p.id}" data-n="${esc(p.username)}">Parolni yangilash</button><a class="btn line sm" href="#/chat/${encodeURIComponent(p.username)}">Xabar</a></div></div>`).join('')||'<p class="mute">Topilmadi.</p>';
    const A=(sel,fn)=>$$('#auL '+sel).forEach(b=>b.onclick=fn(b));
    A('[data-sr]',b=>()=>admDo('admin_set_rating',{p_uid:b.dataset.sr,p_rating:+$(`[data-r="${b.dataset.sr}"]`).value}).then(run,()=>{}));
    A('[data-gc]',b=>()=>admDo('admin_grant_coins',{p_uid:b.dataset.gc,p_amount:+$(`[data-c="${b.dataset.gc}"]`).value},'Tanga berildi').then(run,()=>{}));
    A('[data-ban]',b=>()=>{const v=b.dataset.v==='true';const f=()=>admDo('admin_set_banned',{p_uid:b.dataset.ban,p_banned:v}).then(run,()=>{});v?confirmBox('Bloklash',"Foydalanuvchi o'ynay olmaydi, faol o'yinlari bekor qilinadi.",'Bloklash',f):f()});
    A('[data-pw]',b=>()=>pwModal(b.dataset.pw,b.dataset.n));
    A('[data-vip]',b=>()=>admDo('admin_set_vip',{p_uid:b.dataset.vip,p_vip:b.dataset.v==='true'}).then(run,()=>{}));
    A('[data-adm]',b=>()=>{const v=b.dataset.v==='true';const f=()=>admDo('admin_set_admin',{p_uid:b.dataset.adm,p_admin:v}).then(run,()=>{});v?confirmBox('Admin qilish',"Bu foydalanuvchi ham admin panelga to'liq kira oladi.",'Admin qilish',f):f()});
  };
  $('#auF').onsubmit=e=>{e.preventDefault();run()};$('#auS').onchange=run;run();
}
async function admGames(B){
  const sel='id,white,black,result,reason,status,rated,reported,updated_at,moves,tid,tc';
  const [rep,rec]=await Promise.all([sb.from('games').select(sel).eq('reported',true).order('updated_at',{ascending:false}).limit(30),sb.from('games').select(sel).in('status',['finished','void','active']).order('updated_at',{ascending:false}).limit(40)]);
  const all=[...(rep.data||[]),...(rec.data||[])];const nm=await names(all.flatMap(g=>[g.white,g.black]));
  const row=g=>`<div class="li"><div class="grow"><b>${esc((nm[g.white]||{}).username||'?')}</b> – <b>${esc((nm[g.black]||{}).username||'?')}</b> <span class="tag${g.status==='active'?' live':''}">${esc(g.status==='active'?'davom etmoqda':g.result||g.status)}</span>${g.tid?' <span class="tag gold">turnir</span>':''}<small>${esc(REASON[g.reason]||'')} · ${g.rated?'reytingli':"do'stona"} · ${esc(TCS[g.tc].n)} · ${g.moves.length} yurish · ${ago(g.updated_at)}</small></div>
    <div class="row"><a class="btn line sm" href="#/g/${g.id}">Ko'rish</a>${g.status!=='active'&&g.moves.length?`<a class="btn gold sm" href="#/g/${g.id}?ana">Tahlil</a>`:''}${g.status==='finished'?`<button class="btn red sm" data-vg="${g.id}">Bekor qilish</button>`:''}${g.reported?`<button class="btn line sm" data-dg="${g.id}">Shikoyatni yopish</button>`:''}</div></div>`;
  B.innerHTML=`<h3>Shikoyatlar</h3><div class="card list">${(rep.data||[]).length?rep.data.map(row).join(''):'<p class="mute">Shikoyat yo\'q.</p>'}</div>
    <p class="mute">"Bekor qilish" o'yinni hisobdan chiqaradi va ikkala o'yinchining reytingini qaytaradi.</p>
    <h3 style="margin-top:14px">So'nggi o'yinlar</h3><div class="card list">${(rec.data||[]).map(row).join('')}</div>`;
  $$('#admBox [data-vg]').forEach(b=>b.onclick=()=>confirmBox("O'yinni bekor qilish","Reyting o'zgarishlari qaytariladi.",'Bekor qilish',()=>admDo('admin_void_game',{p_id:b.dataset.vg}).then(()=>loadAdmin('games'),()=>{})));
  $$('#admBox [data-dg]').forEach(b=>b.onclick=()=>admDo('admin_dismiss_report',{p_id:b.dataset.dg}).then(()=>loadAdmin('games'),()=>{}));
}
async function admTours(B){
  const [{data},{data:pl}]=await Promise.all([sb.from('tournaments').select('*').order('starts_at',{ascending:false}).limit(50),sb.from('tournament_players').select('tid,uid,score,games').order('score',{ascending:false})]);
  const byT={};(pl||[]).forEach(p=>(byT[p.tid]=byT[p.tid]||[]).push(p));
  const nm=await names((pl||[]).map(p=>p.uid));
  const d0=new Date(Date.now()+10*60000);d0.setSeconds(0,0);const loc=new Date(d0-d0.getTimezoneOffset()*60000).toISOString().slice(0,16);
  B.innerHTML=`<form class="card" id="tF" style="display:grid;gap:10px"><h3>Yangi turnir</h3>
    <div class="seg" id="tKind" style="margin:0"><button type="button" data-k="cup" class="on">Saralash + Final</button><button type="button" data-k="one">Bitta bosqich</button><button type="button" data-k="prac">Mashq (reytingsiz)</button><button type="button" data-k="team">Jamoaviy (klublar)</button></div>
    <p class="mute pracf" style="margin:0" hidden>Mashq turniri: reytingsiz, sovrinsiz, bitta bosqich. Ishtirokchilarga turnir sahifasida "admin dvijok yordamidan foydalanishi mumkin" deb oldindan yoziladi.</p>
    <label class="f">Nomi<input id="tN" maxlength="50" value="Global Chess Kubogi" required></label>
    <div class="g2"><label class="f">Vaqt nazorati<select id="tTc">${TCS.map((x,i)=>`<option value="${i}"${i===1?' selected':''}>${esc(x.n)}</option>`).join('')}</select></label>
    <label class="f"><span id="tSL">Saralash boshlanishi</span><input id="tS" type="datetime-local" value="${loc}" required></label>
    <label class="f"><span id="tML">Saralash davomiyligi (daqiqa)</span><input id="tM" type="number" min="10" max="10080" value="60" required></label>
    <label class="f cupf">Final boshlanishi<input id="tFS" type="datetime-local" value="${locAdd(loc,90)}"></label>
    <label class="f cupf">Final davomiyligi (daqiqa)<input id="tFM" type="number" min="10" max="1440" value="60"></label>
    <label class="f cupf">Finalga nechta kishi chiqadi<select id="tSz">${[4,8,16,32].map(n=>`<option${n===8?' selected':''}>${n}</option>`).join('')}</select></label>
    <label class="f">Qo'shimcha tanga sovrini (ixtiyoriy)<input id="tC" type="number" min="0" value="0"></label></div>
    <div class="f"><span id="tPL">Final sovrini (o'yinchilarga ko'rinadi)</span>
      <div class="pzr"><b>🥇</b><input id="tP1" maxlength="40" value="300 000 so'm"></div>
      <div class="pzr"><b>🥈</b><input id="tP2" maxlength="40" value="200 000 so'm"></div>
      <div class="pzr"><b>🥉</b><input id="tP3" maxlength="40" value="100 000 so'm"></div></div>
    <p class="mute" style="margin:0">Kirish bepul. Sovrinni o'zingiz berasiz: turnir tugagach g'oliblar ro'yxati shu yerda chiqadi, ular bilan chatda bog'lanasiz.</p>
    <button class="btn gold">Turnir yaratish</button></form>
    <h3 style="margin-top:14px">Turnirlar</h3>${(data||[]).map(x=>{const s=tStat(x),ps=byT[x.id]||[];return`<div class="ucard"><div class="row" style="justify-content:space-between"><b>${stageTag(x)}${esc(x.name)}</b><span class="tag ${s==='live'?'live':s==='soon'?'gold':''}">${s==='live'?'JONLI':s==='soon'?'TEZ ORADA':'TUGADI'}</span></div>
      <div class="mute" style="font-size:13px">${new Date(x.starts_at).toLocaleString()} → ${new Date(x.ends_at).toLocaleTimeString().slice(0,5)} · ${esc(TCS[x.tc].n)} · ${ps.length} o'yinchi${x.prize?' · 🏆 '+esc(x.prize):''}${x.coins?' · '+x.coins+' tanga'+(x.paid?' (berilgan)':''):''}</div>
      ${s==='done'&&ps.length?`<div>${ps.slice(0,3).map((p,i)=>`${['🥇','🥈','🥉'][i]} <a href="#/chat/${encodeURIComponent((nm[p.uid]||{}).username||'')}">${esc((nm[p.uid]||{}).username||'?')}</a> (${p.score} ochko)`).join(' &nbsp; ')}</div>`:''}
      <div class="ua"><a class="btn line sm" href="#/t/${x.id}">Ochish</a>${s==='done'&&x.coins&&!x.paid?`<button class="btn gold sm" data-pay="${x.id}">Tangalarni berish</button>`:''}<button class="btn red sm" data-del="${x.id}">O'chirish</button></div></div>`}).join('')||'<p class="mute">Hali turnir yo\'q.</p>'}`;
  let kind='cup';const setKind=k=>{kind=k;$$('#tKind button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));$$('#tF .cupf').forEach(e=>e.hidden=k!=='cup');$$('#tF .pracf').forEach(e=>e.hidden=k!=='prac');$('#tC').closest('label').hidden=k==='prac';$('#tPL').parentElement.hidden=k==='prac';$('#tSL').textContent=k==='cup'?'Saralash boshlanishi':'Boshlanishi';$('#tML').textContent=k==='cup'?'Saralash davomiyligi (daqiqa)':'Davomiyligi (daqiqa)';$('#tPL').textContent=k==='cup'?"Final sovrini (o'yinchilarga ko'rinadi)":"Sovrin (o'yinchilarga ko'rinadi)";$('#tM').max=k==='cup'?10080:1440};
  $$('#tKind button').forEach(b=>b.onclick=()=>setKind(b.dataset.k));setKind('cup');
  const syncF=()=>{$('#tFS').value=locAdd($('#tS').value,(+$('#tM').value||60)+30)};$('#tS').onchange=syncF;$('#tM').onchange=syncF;
  $('#tF').onsubmit=async e=>{e.preventDefault();if(kind==='cup'){try{await admDo('admin_create_cup',{p_name:$('#tN').value,p_tc:+$('#tTc').value,p_q_starts:new Date($('#tS').value).toISOString(),p_q_minutes:+$('#tM').value,p_f_starts:new Date($('#tFS').value).toISOString(),p_f_minutes:+$('#tFM').value,p_size:+$('#tSz').value,p_prize:prizeStr(),p_coins:+$('#tC').value||0},'Saralash va Final yaratildi');loadAdmin('tours')}catch(x){}return}
    const pr=kind==='prac';try{const t=await admDo('admin_create_tournament',{p_name:$('#tN').value,p_tc:+$('#tTc').value,p_starts:new Date($('#tS').value).toISOString(),p_minutes:+$('#tM').value,p_prize:pr?'':prizeStr(),p_coins:pr?0:(+$('#tC').value||0)},pr?'Mashq turniri yaratildi':'Turnir yaratildi');if(pr)await rpc('admin_set_tour_practice',{p_tid:t.id,p_on:true});if(kind==='team')await rpc('admin_set_tour_team',{p_tid:t.id,p_on:true});loadAdmin('tours')}catch(x){toast(errMsg(x))}};
  $$('#admBox [data-del]').forEach(b=>b.onclick=()=>confirmBox("Turnirni o'chirish","Jadval o'chadi, o'ynalgan o'yinlar saqlanadi.","O'chirish",()=>admDo('admin_delete_tournament',{p_id:b.dataset.del}).then(()=>loadAdmin('tours'),()=>{})));
  $$('#admBox [data-pay]').forEach(b=>b.onclick=()=>admDo('admin_pay_tournament',{p_id:b.dataset.pay},'Tangalar berildi').then(()=>loadAdmin('tours'),()=>{}));
}
async function admAnn(B){
  const {data}=await sb.from('app_settings').select('*').eq('key','announcement').maybeSingle();
  B.innerHTML=`<div class="card" style="display:grid;gap:10px"><h3>E'lon</h3><p class="mute" style="margin:0">Asosiy sahifaning tepasida hamma o'yinchilarga ko'rinadi.</p><textarea id="anT" maxlength="300" placeholder="Masalan: Shanba kuni soat 20:00 da blits turnir, sovrin 300 000 so'm!">${esc(data?data.value:'')}</textarea><div class="row"><button class="btn gold" id="anS">Saqlash</button><button class="btn line" id="anC">O'chirish</button></div></div>`;
  $('#anS').onclick=()=>admDo('admin_set_setting',{p_key:'announcement',p_value:$('#anT').value.trim()},"E'lon saqlandi").then(loadSettingsAnn,()=>{});
  $('#anC').onclick=()=>admDo('admin_set_setting',{p_key:'announcement',p_value:''},"E'lon o'chirildi").then(()=>{$('#anT').value='';loadSettingsAnn()},()=>{});
  const {data:ad}=await sb.from('app_settings').select('value').eq('key','ads').maybeSingle();let cur=[];try{cur=JSON.parse((ad&&ad.value)||'[]')}catch(e){}
  B.insertAdjacentHTML('beforeend',`<div class="card" style="display:grid;gap:10px;margin-top:14px"><h3>Reklama</h3><p class="mute" style="margin:0">O'yin paytida doska ostida kichik qatorda chiqadi va har 7 soniyada almashadi. Har qatorga bitta reklama yozing. Havola qo'shish uchun matndan keyin <b>|</b> belgisini qo'ying.</p><textarea id="adT" rows="5" placeholder="Masalan:\nTelegram kanalimizga obuna bo'ling | https://t.me/kanal_nomi\nShanba kuni katta turnir!">${esc(cur.map(a=>a.t+(a.u?' | '+a.u:'')).join('\n'))}</textarea><div class="row"><button class="btn gold" id="adS">Saqlash</button><button class="btn line" id="adC">Hammasini o'chirish</button></div></div>`);
  const saveAds=v=>admDo('admin_set_setting',{p_key:'ads',p_value:JSON.stringify(v)},v.length?'Reklama saqlandi':"Reklama o'chirildi").then(()=>{ADS=null},()=>{});
  $('#adS').onclick=()=>{const v=$('#adT').value.split('\n').map(l=>l.trim()).filter(Boolean).slice(0,20).map(l=>{const i=l.lastIndexOf('|');let t=l,u='';if(i>0){const x=l.slice(i+1).trim();if(/^https?:\/\//i.test(x)){t=l.slice(0,i).trim();u=x}}return{t:t.slice(0,120),u}});saveAds(v)};
  $('#adC').onclick=()=>{$('#adT').value='';saveAds([])};
}
async function admMsg(B){
  B.innerHTML=`<form class="card" id="amF" style="display:grid;gap:10px"><h3>Foydalanuvchiga xabar</h3><p class="mute" style="margin:0">Admin har kimga yoza oladi. Masalan turnir g'olibiga.</p><input id="amU" placeholder="Foydalanuvchi nomi" autocapitalize="none" required><textarea id="amT" maxlength="500" required placeholder="Xabar matni"></textarea><button class="btn gold">Yuborish</button></form>`;
  $('#amF').onsubmit=async e=>{e.preventDefault();const {data}=await sb.from('profiles').select('id').ilike('username',$('#amU').value.trim().replace(/[%_\\]/g,'\\$&')).limit(1);if(!data||!data[0]){toast('Foydalanuvchi topilmadi');return}
    try{await admDo('send_message',{p_to:data[0].id,p_body:$('#amT').value},'Yuborildi');$('#amT').value=''}catch(x){}};
}

/* ---------- qishki bezak: qor yog'ishi ---------- */
function hatOn(){return false}
function winterOn(){if(SET.winter!=null)return SET.winter;const m=new Date().getMonth();return m===11||m<=1}
let snowRAF=null;
function applyWinter(){const on=winterOn()&&!SET.light;document.documentElement.classList.toggle('winter',on);document.documentElement.classList.toggle('hats',hatOn());
  const cv=$('#snow');if(!cv)return;cancelAnimationFrame(snowRAF);snowRAF=null;const cx=cv.getContext('2d');
  {const b=$('#bsnow');if(b)b.hidden=!on}
  if(!on||matchMedia('(prefers-reduced-motion: reduce)').matches){cx.clearRect(0,0,cv.width,cv.height);cv.hidden=!on;if(on)drawStatic();return}
  cv.hidden=false;let W,H,F=[],t=0;const dpr=Math.min(2,devicePixelRatio||1);
  // yumshoq qor parchasi (xira chetli) va katta kristall shakllari oldindan chiziladi
  const soft=document.createElement('canvas');soft.width=soft.height=64;{const c=soft.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64)}
  const cry=document.createElement('canvas');cry.width=cry.height=64;{const c=cry.getContext('2d');c.translate(32,32);c.strokeStyle='rgba(255,255,255,.95)';c.lineCap='round';c.shadowColor='rgba(186,230,253,.9)';c.shadowBlur=4;
    for(let k=0;k<6;k++){c.rotate(Math.PI/3);c.lineWidth=2.4;c.beginPath();c.moveTo(0,0);c.lineTo(0,-26);c.stroke();c.lineWidth=1.6;for(const y of [-10,-17]){c.beginPath();c.moveTo(0,y);c.lineTo(-6,y-6);c.moveTo(0,y);c.lineTo(6,y-6);c.stroke()}}}
  const mk=(top)=>{const z=Math.random();const layer=z<.55?0:z<.9?1:2;// 0 uzoq, 1 o'rta, 2 yaqin
    const r=layer===0?1+Math.random()*1.4:layer===1?2+Math.random()*2.2:5+Math.random()*5;
    return{x:Math.random()*W,y:top?-20-Math.random()*H*.2:Math.random()*H,r,layer,vy:(layer===0?.35:layer===1?.7:1.15)+Math.random()*.4,ph:Math.random()*6.28,sw:.4+Math.random()*1.1,o:layer===0?.35+Math.random()*.3:layer===1?.6+Math.random()*.3:.75+Math.random()*.2,
      cr:layer===2&&Math.random()<.45,rot:Math.random()*6.28,vr:(Math.random()-.5)*.02}};
  const size=()=>{W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cx.setTransform(dpr,0,0,dpr,0,0);const n=Math.round(Math.min(140,Math.max(50,W*H/7000)));F=Array.from({length:n},()=>mk(false))};
  size();onresize=size;
  const step=()=>{snowRAF=requestAnimationFrame(step);if(document.hidden)return;t+=1;cx.clearRect(0,0,W,H);
    const wind=Math.sin(t/420)*.6+Math.sin(t/97)*.25;// shamol asta o'zgaradi
    for(const f of F){f.y+=f.vy;f.ph+=.012+f.layer*.004;f.x+=Math.sin(f.ph)*f.sw*.5+wind*(.4+f.layer*.5);f.rot+=f.vr;
      if(f.y>H+20||f.x<-30||f.x>W+30){Object.assign(f,mk(true));if(wind>.3)f.x-=W*.2}
      cx.globalAlpha=f.o;const d=f.r*2;
      if(f.cr){cx.save();cx.translate(f.x,f.y);cx.rotate(f.rot);cx.drawImage(cry,-d,-d,d*2,d*2);cx.restore()}
      else cx.drawImage(soft,f.x-d,f.y-d,d*2,d*2)}
    cx.globalAlpha=1;boardSnow()};
  // doska ustidagi qor
  const bs=$('#bsnow'),bc=bs&&bs.getContext('2d');let BF=[],bw=0;
  const boardSnow=()=>{if(!bs||!bs.offsetParent){return}const w=bs.clientWidth;if(!w)return;
    if(w!==bw){bw=w;bs.width=w*dpr;bs.height=w*dpr;bc.setTransform(dpr,0,0,dpr,0,0);BF=Array.from({length:26},()=>({x:Math.random()*w,y:Math.random()*w,r:1+Math.random()*2.6,vy:.25+Math.random()*.55,ph:Math.random()*6.28,o:.5+Math.random()*.4}))}
    bc.clearRect(0,0,w,w);const wind=Math.sin(t/420)*.5;
    for(const f of BF){f.y+=f.vy;f.ph+=.02;f.x+=Math.sin(f.ph)*.45+wind*.5;if(f.y>w+6){f.y=-6;f.x=Math.random()*w}if(f.x>w+6)f.x=-6;if(f.x<-6)f.x=w+6;
      bc.globalAlpha=f.o;const d=f.r*2;bc.drawImage(soft,f.x-d,f.y-d,d*2,d*2)}bc.globalAlpha=1};
  step();
  function drawStatic(){}
}

/* iPhone: bir joyga ikki marta tez bosganda kattalashmasin */
{let lt=0;document.addEventListener('touchend',e=>{const n=Date.now();if(n-lt<350&&e.changedTouches.length===1&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();const t=e.target.closest('button,a,label,[data-q],[data-v],[data-t]')||e.target;if(t&&t.click)t.click()}lt=n},{passive:false});
 document.addEventListener('gesturestart',e=>e.preventDefault());}
/* doskalarda iOS ishoralarini butunlay o'chirish: har bir bosish oddiy bosish bo'lib qoladi */
document.addEventListener('touchstart',e=>{const b=e.target.closest&&e.target.closest('#board,.ckb');if(b&&e.touches.length===1)e.preventDefault()},{passive:false});
document.addEventListener('touchend',e=>{const b=e.target.closest&&e.target.closest('#board,.ckb');if(!b||e.changedTouches.length!==1||e.defaultPrevented)return;e.preventDefault();if(b.classList.contains('ckb')){const q=e.target.closest('[data-q]');if(q)q.click()}},{passive:false});
/* ---------- ishga tushirish ---------- */
(async()=>{
  applyTheme();applyI18n();
  $('#cfgBanner').hidden=hasSrv;
  if(hasSrv){try{await loadMe()}catch(e){}loadSettingsAnn();}
  route();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
})();
