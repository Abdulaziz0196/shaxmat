(()=>{'use strict';
if(/^#(xona=|onlayn)/.test(location.hash)){location.replace('klassik.html'+location.hash);return}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cfg=window.SHX_CONFIG||{};
const hasSrv=!!(cfg.url&&cfg.anonKey&&window.supabase);
const sb=hasSrv?supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true}}):null;
const SF_URL=window.SHX_SF_URL||'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';
const TCS=[{n:'Vaqtsiz'},{n:'3 + 2',m:3,i:2},{n:'5 + 3',m:5,i:3},{n:'10 + 0',m:10,i:0},{n:'15 + 10',m:15,i:10}];
const LV=[{n:'Oson',skill:1,t:250},{n:"O'rta",skill:8,t:500},{n:'Kuchli',skill:15,t:1000},{n:'Maksimal',skill:20,t:2200}];
const GL={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'},VS='︎';
const PVAL={p:1,n:3,b:3,r:5,q:9,k:0};
const NAME={p:'piyoda',n:'ot',b:'fil',r:'ruh',q:'farzin',k:'shoh'};
const ACC2={p:'piyodani',n:'otni',b:'filni',r:'ruhni',q:'farzinni'};
const REASON={checkmate:'Mat',resign:'Taslim bo\'lish',timeout:'Vaqt tugadi',stalemate:'Pat',repetition:'Uch marta takrorlanish',insufficient:'Donalar yetarli emas',fifty:'50 yurish qoidasi',agreement:'Kelishuv',abort:'Bekor qilindi',banned:'Foydalanuvchi bloklandi'};
let ME=null,skew=0,LOBBY={tc:2,rated:true},installEv=null,pending=null;

/* ---------- yordamchilar ---------- */
let toastT=null;
function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,4500)}
async function rpc(name,args){const {data,error}=await sb.rpc(name,args||{});if(error)throw new Error(error.message);return data}
const errMsg=e=>(e&&e.message)||'Xatolik. Qayta urinib ko\'ring.';
async function names(ids){ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return{};const {data}=await sb.from('profiles').select('id,username,rating').in('id',ids);const m={};(data||[]).forEach(p=>m[p.id]=p);return m}
const tcName=g=>(TCS[g.tc]||TCS[0]).n;
const ago=t=>{const s=Math.max(0,(Date.now()-Date.parse(t))/1000);return s<60?'hozir':s<3600?Math.floor(s/60)+' daq. oldin':s<86400?Math.floor(s/3600)+' soat oldin':Math.floor(s/86400)+' kun oldin'};

/* ---------- dvigatel (mashq va maslahatchi uchun) ---------- */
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
function fallback(fen,n){const g=new Chess(fen);const r=g.moves({verbose:true}).map(m=>{g.move(m);const v=-ng(g,2,-1e9,1e9);g.undo();return{cp:v,mate:null,pv:[m.from+m.to+(m.promotion||'')]}}).sort((a,b)=>b.cp-a.cp);return{best:r[0].pv[0],lines:r.slice(0,n)}}
function analyze(fen,o){
  o=Object.assign({multipv:3,skill:20,t:900},o);
  const job=chain.then(async()=>{
    const ok=await engineReady();if(!ok)return fallback(fen,o.multipv);
    return new Promise(res=>{
      const lines=[];
      cur=l=>{
        if(l.startsWith('info')&&l.includes(' pv ')){const m=l.match(/ multipv (\d+)/),sc=l.match(/ score (cp|mate) (-?\d+)/);if(sc&&!/bound/.test(l)){const i=m?+m[1]-1:0;lines[i]={cp:sc[1]==='cp'?+sc[2]:null,mate:sc[1]==='mate'?+sc[2]:null,pv:l.split(' pv ')[1].trim().split(' ')}}}
        else if(l.startsWith('bestmove')){cur=null;res({best:l.split(' ')[1],lines:lines.filter(Boolean)})}
      };
      W.postMessage('setoption name MultiPV value '+o.multipv);W.postMessage('setoption name Skill Level value '+o.skill);
      W.postMessage('position fen '+fen);W.postMessage('go movetime '+o.t);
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
    if(m.captured)p.push(`Bu yurish bilan rakibning ${ACC2[m.captured]} olasiz.`);
    if(m.promotion)p.push('Piyoda yangi donaga aylanadi.');
    if(!m.captured&&m.piece==='p'&&['d4','e4','d5','e5'].includes(m.to))p.push("Markazni egallaydi, bu o'yinning boshida muhim.");
    if(!m.captured&&(m.piece==='n'||m.piece==='b')&&(m.from[1]==='1'||m.from[1]==='8'))p.push("Donangizni o'yinga olib chiqadi, bu rivojlantirish deyiladi.");
  }
  if(g.in_checkmate())p.push("Bu mat, o'yin yutildi!");else if(g.in_check())p.push('Rakib shohiga shox beradi.');
  const l=an.lines[0];
  if(l){if(l.mate!=null)p.push(l.mate>0?`Mat topilgan: ${l.mate} yurishda mat qilish mumkin.`:`Ehtiyot bo'ling, rakibda ${-l.mate} yurishlik mat xavfi bor.`);
    else{const c=l.cp;p.push(c>300?'Sizda katta ustunlik bor, ehtiyotkor davom eting.':c>100?'Siz biroz ustunsiz.':c>-100?'Pozitsiya taxminan teng.':c>-300?"Pozitsiya biroz qiyin, himoyaga e'tibor bering.":"Qiyin vaziyat, eng avval o'z donalaringizni himoya qiling.")}}
  return p.join(' ');
}

/* ---------- marshrutlar ---------- */
const VIEWS=['lobby','practice','top','profile','auth','game','admin'];
function show(v){VIEWS.forEach(x=>$('#v-'+x).hidden=x!==v);$$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.r===(v==='game'?'lobby':v)));window.scrollTo(0,0)}
function go(h){if(location.hash===h)route();else location.hash=h}
async function route(){
  stopGame();stopLobby();
  const parts=location.hash.replace(/^#\/?/,'').split('/');const r=parts[0]||'lobby';
  if(r==='practice'){show('practice');return}
  if(r==='top'){show('top');loadTop();return}
  if(r==='u'&&parts[1]){show('profile');loadProfile(decodeURIComponent(parts[1]));return}
  if(r==='admin'){if(!ME||!ME.is_admin){toast('Faqat admin uchun');go('#/');return}show('admin');loadAdmin();return}
  if(r==='g'&&parts[1]){if(!hasSrv){go('#/');return}show('game');openLive(parts[1]);return}
  if(r==='login'){showAuth();return}
  show('lobby');startLobby();
}
addEventListener('hashchange',route);

/* ---------- kirish va ro'yxatdan o'tish ---------- */
let authTab='in';
function showAuth(redirect){if(redirect)pending=redirect;show('auth');setAuthTab(authTab)}
function needLogin(){if(!hasSrv){toast('Server ulanmagan');return true}if(!ME){pending=location.hash||'#/';showAuth(pending);toast('Avval kiring yoki ro\'yxatdan o\'ting');return true}return false}
function setAuthTab(t){authTab=t;$$('#v-auth .tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));$('#aBtn').textContent=t==='in'?'Kirish':"Ro'yxatdan o'tish";$('#aPass').autocomplete=t==='in'?'current-password':'new-password';$('#aNote').textContent=t==='up'?"Foydalanuvchi nomi 3-20 ta harf, raqam yoki _. Parolni unutsangiz tiklab bo'lmaydi, shuning uchun eslab qoling.":'';$('#aErr').textContent=''}
$$('#v-auth .tabs button').forEach(b=>b.onclick=()=>setAuthTab(b.dataset.t));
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
    }else{
      const {error}=await sb.auth.signInWithPassword({email,password:p});
      if(error)throw new Error(/invalid/i.test(error.message)?"Nom yoki parol noto'g'ri":error.message);
    }
    $('#aPass').value='';
  }catch(x){er.textContent=errMsg(x)}finally{btn.disabled=false}
};
async function loadMe(){
  if(!hasSrv){ME=null;renderWho();return}
  const {data:{session}}=await sb.auth.getSession();
  if(!session){ME=null;renderWho();return}
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  ME=data||null;renderWho();
}
function renderWho(){
  const w=$('#who');w.innerHTML='';
  if(installEv){const b=document.createElement('button');b.textContent="O'rnatish";b.onclick=async()=>{installEv.prompt();await installEv.userChoice;installEv=null;renderWho()};w.append(b)}
  if(ME){const a=document.createElement('a');a.className='me';a.href='#/u/'+encodeURIComponent(ME.username);a.textContent=ME.username+' · '+ME.rating;const o=document.createElement('button');o.textContent='Chiqish';o.onclick=async()=>{await sb.auth.signOut();ME=null;renderWho();go('#/')};w.append(a,o)}
  else if(hasSrv){const b=document.createElement('button');b.textContent='Kirish';b.onclick=()=>showAuth('#/');w.append(b)}
  $('#navAdmin').hidden=!(ME&&ME.is_admin);
}
if(hasSrv)sb.auth.onAuthStateChange(async(ev)=>{
  if(ev==='INITIAL_SESSION')return;
  await loadMe();
  if(ME&&!$('#v-auth').hidden){const t=pending||'#/';pending=null;go(t)}
  else if(!$('#v-game').hidden&&GS&&GS.kind==='live')refreshLive();
});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e;renderWho()});

/* ---------- lobbi ---------- */
let lobT=null;
function renderChips(){
  $('#tcChips').innerHTML=TCS.map((t,i)=>`<button class="chip${LOBBY.tc===i?' on':''}" data-i="${i}">${esc(t.n)}</button>`).join('');
  $('#ratedChips').innerHTML=[[true,'Reytingli'],[false,"Do'stona"]].map(([v,n])=>`<button class="chip${LOBBY.rated===v?' on':''}" data-v="${v}">${n}</button>`).join('');
  $$('#tcChips .chip').forEach(b=>b.onclick=()=>{LOBBY.tc=+b.dataset.i;renderChips()});
  $$('#ratedChips .chip').forEach(b=>b.onclick=()=>{LOBBY.rated=b.dataset.v==='true';renderChips()});
}
function startLobby(){
  renderChips();$('#lobbyNote').textContent=hasSrv?(ME?'':"O'ynash uchun avval kiring yoki ro'yxatdan o'ting."):'Server ulanmagan.';
  $('#cfgBanner').hidden=hasSrv;
  if(!hasSrv){$('#openList').innerHTML='';$('#liveList').innerHTML='';return}
  loadLobby();lobT=setInterval(loadLobby,4000);
}
function stopLobby(){clearInterval(lobT);lobT=null}
async function loadLobby(){
  try{
    const [o,l]=await Promise.all([
      sb.from('games').select('id,tc,rated,created_at,creator,cr:profiles!games_creator_fkey(username,rating)').eq('status','waiting').order('created_at',{ascending:false}).limit(15),
      sb.from('games').select('id,tc,rated,w:profiles!games_white_fkey(username,rating),b:profiles!games_black_fkey(username,rating)').eq('status','active').order('updated_at',{ascending:false}).limit(10)]);
    const open=(o.data||[]).filter(g=>!ME||g.creator!==ME.id);
    $('#openList').innerHTML=open.length?`<table>${open.map(g=>`<tr><td>${esc(g.cr?g.cr.username:'?')} <span class="mute">(${g.cr?g.cr.rating:'?'})</span></td><td>${esc(TCS[g.tc].n)}</td><td>${g.rated?'Reytingli':"Do'stona"}</td><td class="num"><button class="sm pri" data-j="${g.id}">Qo'shilish</button></td></tr>`).join('')}</table>`:'<p class="mute">Hozircha ochiq o\'yin yo\'q. "Tez o\'yin" ni bosing, raqib topilganda boshlanadi.</p>';
    $$('#openList [data-j]').forEach(b=>b.onclick=()=>joinGame(b.dataset.j));
    const live=l.data||[];
    $('#liveList').innerHTML=live.length?`<table>${live.map(g=>`<tr><td>${esc(g.w?g.w.username:'?')} <span class="mute">${g.w?g.w.rating:''}</span> – ${esc(g.b?g.b.username:'?')} <span class="mute">${g.b?g.b.rating:''}</span></td><td>${esc(TCS[g.tc].n)}</td><td class="num"><a href="#/g/${g.id}">Tomosha</a></td></tr>`).join('')}</table>`:'<p class="mute">Hozir o\'yin yo\'q.</p>';
  }catch(e){}
}
async function joinGame(id){if(needLogin())return;try{await rpc('join_game',{p_id:id});go('#/g/'+id)}catch(e){toast(errMsg(e));loadLobby()}}
$('#quickBtn').onclick=async()=>{if(needLogin())return;const b=$('#quickBtn');b.disabled=true;try{const g=await rpc('quick_match',{p_tc:LOBBY.tc,p_rated:LOBBY.rated});go('#/g/'+g.id)}catch(e){toast(errMsg(e))}finally{b.disabled=false}};
$('#friendBtn').onclick=async()=>{if(needLogin())return;const b=$('#friendBtn');b.disabled=true;try{const g=await rpc('create_game',{p_tc:LOBBY.tc,p_rated:LOBBY.rated,p_color:'r'});go('#/g/'+g.id)}catch(e){toast(errMsg(e))}finally{b.disabled=false}};

/* ---------- o'yin ekrani ---------- */
let GS=null,pollT=null,tickT=null,chan=null;
const opp=c=>c==='w'?'b':'w';
function newGS(kind){return{kind,id:null,g:null,chess:new Chess(),me:null,flip:false,sel:null,last:null,view:null,arrows:[],nm:{},sending:false,busy:false,over:false,anchor:null,claimT:0,showEnd:false,verified:null,lvl:2,hint:'',rs:null}}
function stopGame(){clearInterval(pollT);clearInterval(tickT);pollT=tickT=null;if(chan&&sb){try{sb.removeChannel(chan)}catch(e){}}chan=null;GS=null;$('#endOv').hidden=true;$('#promoOv').hidden=true}
async function syncSkew(){try{const t0=Date.now();const ms=await rpc('now_ms');skew=Number(ms)-(t0+Date.now())/2}catch(e){}}
async function openLive(id){
  GS=newGS('live');GS.id=id;const my=GS;
  status('Yuklanmoqda','');await syncSkew();
  try{
    const {data,error}=await sb.from('games').select('*').eq('id',id).maybeSingle();
    if(my!==GS)return;
    if(error||!data){status("O'yin topilmadi",'');return}
    await applyRow(data,true);
  }catch(e){status('Xatolik',errMsg(e));return}
  if(my!==GS)return;
  pollT=setInterval(refreshLive,1500);tickT=setInterval(tick,200);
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
  // yurishlarni sinxronlash
  const h=my.chess.history();let ok=h.length<=row.moves.length&&h.every((x,i)=>x===row.moves[i]);
  if(!ok){my.chess=new Chess();for(const s of row.moves){if(!my.chess.move(s)){my.bad=true;break}}}
  else for(const s of row.moves.slice(h.length)){if(!my.chess.move(s)){my.bad=true;break}}
  const hv=my.chess.history({verbose:true});my.last=hv.length?hv[hv.length-1]:null;
  if(my.view!=null&&my.view>=hv.length)my.view=null;
  my.sel=null;
  my.anchor=row.last_move_at?{w:row.wtime,b:row.btime,at:Date.parse(row.last_move_at)-skew}:null;
  if(old&&old.status==='active'&&row.status!=='active'){my.showEnd=true;if(my.me){loadMe()}verifyEnd()}
  if(row.status==='finished'||row.status==='void')my.over=true;
  render();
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
/* soat */
function clockInfo(){
  const g=GS&&GS.g;if(!g||g.status==='waiting'||!g.base_ms)return null;
  const a=GS.anchor,n=g.moves.length,tm=n%2===0?'w':'b';
  const on=g.status==='active'&&n>=2;
  const rem=c=>{let v=c==='w'?g.wtime:g.btime;if(v==null)v=g.base_ms;if(on&&tm===c&&a)v-=(Date.now()-a.at);return Math.max(0,v)};
  return{rem,on,tm};
}
const fmtClk=ms=>{const t=Math.ceil(ms/1000);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
function tick(){
  const ci=clockInfo();if(!ci)return;
  ['w','b'].forEach(c=>{const el=$('#clk-'+c);if(!el)return;const v=ci.rem(c);el.hidden=false;el.textContent=fmtClk(v);el.classList.toggle('run',ci.on&&ci.tm===c);el.classList.toggle('low',v<20000)});
  if(ci.on&&GS.me&&ci.rem(ci.tm)<=0&&Date.now()-GS.claimT>1500){GS.claimT=Date.now();rpc('claim_timeout',{p_id:GS.id}).then(r=>r&&applyRow(r)).catch(()=>{})}
}
/* ko'rinish */
function pos(){if(GS.view==null)return GS.chess;const c=new Chess();GS.chess.history().slice(0,GS.view).forEach(s=>c.move(s));return c}
function baseBottom(){return GS.me||'w'}
function bottomColor(){return GS.flip?opp(baseBottom()):baseBottom()}
function sqAt(i){let r=i>>3,f=i&7;if(bottomColor()==='b'){r=7-r;f=7-f}return'abcdefgh'[f]+(8-r)}
function canMoveNow(){
  if(!GS||GS.view!=null||GS.sending)return false;
  if(GS.kind==='practice')return!GS.busy&&!GS.over&&GS.chess.turn()===GS.me;
  if(GS.kind==='live')return GS.g&&GS.g.status==='active'&&GS.me&&GS.chess.turn()===GS.me;
  return false;
}
function kingSq(c,ch){const b=ch.board();for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=b[r][f];if(p&&p.type==='k'&&p.color===c)return'abcdefgh'[f]+(8-r)}}
function drawBoard(){
  const ch=pos(),mine=canMoveNow();
  const tg=mine&&GS.sel?GS.chess.moves({square:GS.sel,verbose:true}):[];
  const hv=ch.history({verbose:true}),lm=hv.length?hv[hv.length-1]:null;
  const ck=ch.in_check()?kingSq(ch.turn(),ch):null;
  let h='';
  for(let i=0;i<64;i++){
    const sq=sqAt(i),p=ch.get(sq),f=sq.charCodeAt(0)-97,r=+sq[1];const c=['sq',(f+r)%2?'l':'d'];
    if(lm&&(lm.from===sq||lm.to===sq))c.push('lm');if(GS.sel===sq&&mine)c.push('sel');
    const t=tg.find(m=>m.to===sq);if(t){c.push('tg');if(p||t.flags.includes('e'))c.push('cp')}
    if(ck===sq)c.push('chk');
    h+=`<div class="${c.join(' ')}" data-sq="${sq}" role="gridcell">`;
    if((i&7)===0)h+=`<span class="co r">${sq[1]}</span>`;if(i>55)h+=`<span class="co f">${sq[0]}</span>`;
    if(p)h+=`<span class="pc ${p.color==='w'?'pw':'pb'}">${GL[p.type]+VS}</span>`;h+='</div>';
  }
  $('#board').innerHTML=h;
  const cen=sq=>{let f=sq.charCodeAt(0)-97,r=8-+sq[1];if(bottomColor()==='b'){f=7-f;r=7-r}return[f+.5,r+.5]};
  $('#ag').innerHTML=GS.view!=null?'':GS.arrows.map(a=>{const[x1,y1]=cen(a.from),[x2,y2]=cen(a.to);const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),k=(L-.45)/L,ux=dx/L,uy=dy/L,ex=x1+dx*k,ey=y1+dy*k,hw=(a.w||.2)*1.6,hl=.38,bx=x2-ux*.12,by=y2-uy*.12;
    return`<g opacity="${a.o||.85}"><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${a.c}" stroke-width="${a.w||.2}" stroke-linecap="round"/><polygon fill="${a.c}" points="${bx},${by} ${bx-ux*hl-uy*hw},${by-uy*hl+ux*hw} ${bx-ux*hl+uy*hw},${by-uy*hl-ux*hw}"/></g>`}).join('');
}
function playerRow(c){
  const g=GS.g,ch=pos();let nm,rt='';
  if(GS.kind==='practice'){nm=c===GS.me?(ME?ME.username:'Siz'):'Stockfish';rt=c===GS.me?'':LV[GS.lvl].n}
  else{const id=g&&(c==='w'?g.white:g.black);const p=id&&GS.nm[id];nm=p?p.username:(g&&g.status==='waiting'?'Raqib kutilmoqda':'?');rt=p?String(p.rating):''}
  const cnt={w:{p:8,n:2,b:2,r:2,q:1},b:{p:8,n:2,b:2,r:2,q:1}};
  for(const row of ch.board())for(const p of row)if(p&&p.type!=='k')cnt[p.color][p.type]--;
  const mat=x=>Object.keys(cnt[x]).reduce((s,k)=>s+cnt[x][k]*PVAL[k],0);
  const o=opp(c),caps=['q','r','b','n','p'].map(k=>(GL[k]+VS).repeat(Math.max(0,cnt[o][k]))).join('');
  const diff=mat(o)-mat(c);
  return`<span class="dot" style="background:${c==='w'?'#f4efe6;border:1px solid #888':'#231c17'}"></span><span>${esc(nm)}</span><small>${esc(rt)}</small><span class="cap">${caps}${diff>0?`<b style="font:600 13px Inter;letter-spacing:0;margin-left:4px">+${diff}</b>`:''}</span><span class="clk" id="clk-${c}" hidden></span>`;
}
function status(t,s,think){const e=$('#status');e.textContent=t;e.className=think?'think':'';$('#sub').textContent=s||''}
function render(){
  if(!GS)return;
  const g=GS.g,ch=GS.chess,b=bottomColor();
  $('#topP').innerHTML=playerRow(opp(b));$('#botP').innerHTML=playerRow(b);
  drawBoard();renderMoves();renderStatus();renderCtl();renderEnd();
  const canAdv=!!(ME&&ME.is_admin&&(GS.kind==='practice'||GS.kind==='replay'||(GS.kind==='live'&&g&&!g.rated&&GS.me)));
  $('#advCard').hidden=!canAdv;$('#hintTxt').textContent=GS.hint||'';
  $('#drawBanner').hidden=!(GS.kind==='live'&&g&&g.status==='active'&&g.draw_by&&GS.me&&g.draw_by!==ME.id);
  $('#shareBox').hidden=!(GS.kind==='live'&&g&&g.status==='waiting'&&ME&&g.creator===ME.id);
  if(!$('#shareBox').hidden)$('#shareInp').value=location.origin+location.pathname+'#/g/'+g.id;
  tick();
}
function renderMoves(){
  const hs=GS.chess.history(),cur=GS.view==null?hs.length:GS.view;let h='';
  for(let i=0;i<hs.length;i+=2){h+=`<span class="n">${i/2+1}.</span><span data-p="${i+1}" class="${cur===i+1?'cur':''}">${esc(hs[i])}</span><span data-p="${i+2}" class="${cur===i+2?'cur':''}">${hs[i+1]?esc(hs[i+1]):''}</span>`}
  const ol=$('#moves');ol.innerHTML=h||'<span class="n"></span><span style="grid-column:2/4;color:var(--mute);cursor:default">Hali yurish yo\'q</span>';
  if(GS.view==null)ol.scrollTop=ol.scrollHeight;
  $$('#moves [data-p]').forEach(s=>{if(s.textContent)s.onclick=()=>{const p=+s.dataset.p;GS.view=p>=hs.length?null:p;GS.arrows=[];render()}});
}
function turnTxt(c){return c==='w'?'Oq':'Qora'}
function renderStatus(){
  const g=GS.g,ch=GS.chess;
  if(GS.kind==='practice'){
    if(GS.over)return;
    if(GS.busy){status("Stockfish o'ylayapti",'',true);return}
    status(ch.in_check()?'Shox! Navbat sizda':'Navbat sizda',ch.in_check()?'Shohingizni himoya qiling.':'Donani bosing yoki suring.');return}
  if(!g)return;
  if(g.status==='waiting'){
    if(ME&&g.creator===ME.id)status('Raqib kutilmoqda',`${TCS[g.tc].n} · ${g.rated?'reytingli':"do'stona"}. Raqib topilishi bilan o'yin boshlanadi.`,true);
    else status("O'yin boshlanmagan",'Qo\'shilish tugmasini bosing.');return}
  if(g.status==='void'){status('O\'yin bekor qilindi',REASON[g.reason]||'');return}
  if(g.status==='finished'){const {t,s}=endTexts();status(t,s);return}
  if(GS.view!=null){status('Yurishlar tarixi','Oxirgi holatga qaytish uchun "Oxirgisiga" ni bosing.');return}
  if(GS.me){const mine=ch.turn()===GS.me;status(mine?(ch.in_check()?'Shox! Navbat sizda':'Navbat sizda'):"Raqib o'ylayapti",mine?'Donani bosing yoki suring.':'',!mine)}
  else status(turnTxt(ch.turn())+' yuradi,'?'':'','Siz tomoshabinsiz.');
}
function endTexts(){
  const g=GS.g;if(GS.kind==='practice')return{t:GS.endT||'',s:GS.endS||''};
  const r=g.result,me=GS.me,why=REASON[g.reason]||'';
  let t;
  if(r==='1/2-1/2')t='Durang';
  else if(!me)t=(r==='1-0'?'Oq':'Qora')+' yutdi';
  else t=((r==='1-0')===(me==='w'))?'Siz yutdingiz':'Siz yutqazdingiz';
  let s=why;
  if(g.rated&&g.wdelta!=null&&me){const d=me==='w'?g.wdelta:g.bdelta,nr=(me==='w'?g.wr:g.br)+d;s+=`${why?'. ':''}Reyting: ${nr} (${d>=0?'+':''}${d})`}
  return{t,s};
}
function renderEnd(){
  const ov=$('#endOv');
  const done=GS.kind==='practice'?GS.over:(GS.g&&GS.g.status==='finished');
  if(!(GS.showEnd&&done&&GS.view==null)){ov.hidden=true;return}
  const {t,s}=endTexts();$('#endTitle').textContent=t;$('#endSub').textContent=s;
  const b=$('#endBtns');b.innerHTML='';
  const mk=(txt,cls,fn)=>{const x=document.createElement('button');x.textContent=txt;if(cls)x.className=cls;x.onclick=fn;b.append(x)};
  if(GS.kind==='practice')mk('Yana o\'ynash','pri',()=>go('#/practice'));
  else{mk("Yangi o'yin",'pri',()=>go('#/'));mk("Yopish",'',()=>{GS.showEnd=false;render()})}
  ov.hidden=false;
}
function renderCtl(){
  const c=$('#gCtl');c.innerHTML='';const g=GS.g;
  const mk=(txt,cls,fn,dis)=>{const x=document.createElement('button');x.textContent=txt;if(cls)x.className=cls;x.disabled=!!dis;x.onclick=fn;c.append(x);return x};
  const flip=()=>mk('Doskani aylantirish','',()=>{GS.flip=!GS.flip;GS.arrows=[];render()});
  if(GS.kind==='practice'){
    mk('Yurishni qaytarish','',practiceUndo,!GS.chess.history().length||GS.busy);
    mk("Yangi o'yin",'',()=>go('#/practice'));flip();return}
  if(!g){return}
  if(g.status==='waiting'){
    if(ME&&g.creator===ME.id)mk('Bekor qilish','',async()=>{try{await rpc('cancel_game',{p_id:g.id})}catch(e){}go('#/')});
    else if(ME)mk("Qo'shilish",'pri',async()=>{try{const r=await rpc('join_game',{p_id:g.id});await applyRow(r)}catch(e){toast(errMsg(e));refreshLive()}});
    else mk('Kirish','pri',()=>showAuth(location.hash));
    return}
  if(g.status==='active'&&GS.me){
    const n=g.moves.length;
    if(n<2)mk('Bekor qilish','',async()=>{try{const r=await rpc('abort_game',{p_id:g.id});await applyRow(r)}catch(e){toast(errMsg(e))}});
    else mk('Durang taklif','',async()=>{try{const r=await rpc('offer_draw',{p_id:g.id});if(r)await applyRow(r);toast('Taklif yuborildi')}catch(e){toast(errMsg(e))}},g.draw_by===ME.id);
    const rb=mk('Taslim bo\'lish','',async()=>{
      if(!GS.rs){GS.rs=setTimeout(()=>{GS.rs=null;if(GS)renderCtl()},3000);rb.textContent='Rostdanmi? Yana bosing';return}
      clearTimeout(GS.rs);GS.rs=null;try{const r=await rpc('resign',{p_id:g.id});await applyRow(r)}catch(e){toast(errMsg(e))}});
    if(GS.rs)rb.textContent='Rostdanmi? Yana bosing';
  }
  if(g.status==='finished'&&GS.me&&!g.reported)mk('Shikoyat qilish','ghost',async()=>{try{await rpc('report_game',{p_id:g.id});toast('Shikoyat yuborildi');refreshLive()}catch(e){toast(errMsg(e))}});
  flip();
}
$('#drawYes').onclick=async()=>{try{const r=await rpc('answer_draw',{p_id:GS.id,p_accept:true});await applyRow(r)}catch(e){toast(errMsg(e))}};
$('#drawNo').onclick=async()=>{try{const r=await rpc('answer_draw',{p_id:GS.id,p_accept:false});await applyRow(r)}catch(e){toast(errMsg(e))}};
$('#shareCopy').onclick=()=>{const i=$('#shareInp');try{navigator.clipboard.writeText(i.value).then(()=>toast('Nusxa olindi'),()=>i.select())}catch(e){i.select()}};
function navMove(d){if(!GS)return;const n=GS.chess.history().length,cur=GS.view==null?n:GS.view,nx=Math.max(0,Math.min(n,cur+d));GS.view=nx>=n?null:nx;GS.arrows=[];render()}
$('#nPrev').onclick=()=>navMove(-1);$('#nNext').onclick=()=>navMove(1);$('#nLive').onclick=()=>{if(GS){GS.view=null;render()}};
addEventListener('keydown',e=>{if($('#v-game').hidden)return;if(e.key==='ArrowLeft')navMove(-1);else if(e.key==='ArrowRight')navMove(1);else if(e.key==='Escape'&&GS&&GS.sel){GS.sel=null;render()}});

/* ko'rsatma/surish */
let drag=null;
$('#board').addEventListener('pointerdown',e=>{
  const el=e.target.closest('.sq');if(!el||!GS||!canMoveNow())return;
  const sq=el.dataset.sq,p=GS.chess.get(sq);
  if(GS.sel&&GS.sel!==sq&&GS.chess.moves({square:GS.sel,verbose:true}).some(m=>m.to===sq)){tryMove(GS.sel,sq);return}
  if(p&&p.color===GS.me){GS.sel=sq;GS.arrows=[];drawBoard();
    const pc=$('#board').querySelector(`[data-sq="${sq}"] .pc`);
    if(pc){const gh=pc.cloneNode(true);gh.classList.add('ghost');gh.style.fontSize=getComputedStyle(pc).fontSize;drag={sq,gh,pc,x:e.clientX,y:e.clientY,moved:false};e.preventDefault()}
  }else{GS.sel=null;drawBoard()}
});
addEventListener('pointermove',e=>{if(!drag)return;if(!drag.moved){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;drag.moved=true;document.body.append(drag.gh);drag.pc.style.opacity=.25}drag.gh.style.left=e.clientX+'px';drag.gh.style.top=e.clientY+'px'});
function endDrag(e){if(!drag)return;const d=drag;drag=null;d.gh.remove();d.pc.style.opacity='';if(!d.moved||!e||!GS)return;
  const t=document.elementFromPoint(e.clientX,e.clientY),s=t&&t.closest&&t.closest('.sq');
  if(s&&s.dataset.sq!==d.sq&&GS.chess.moves({square:d.sq,verbose:true}).some(m=>m.to===s.dataset.sq))tryMove(d.sq,s.dataset.sq)}
addEventListener('pointerup',endDrag);addEventListener('pointercancel',()=>endDrag());
function tryMove(from,to){
  const p=GS.chess.get(from);
  if(p&&p.type==='p'&&(to[1]==='8'||to[1]==='1')){
    $('#promoBtns').innerHTML=['q','r','b','n'].map(k=>`<button data-k="${k}" aria-label="${NAME[k]}"><span class="${GS.me==='w'?'pw':'pb'}" style="-webkit-text-stroke-width:1px">${GL[k]+VS}</span></button>`).join('');
    $('#promoOv').hidden=false;
    $('#promoBtns').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('#promoOv').hidden=true;doMove({from,to,promotion:b.dataset.k})};return}
  doMove({from,to,promotion:'q'});
}
async function doMove(mv){
  if(!GS||!canMoveNow())return;const my=GS;
  const m=my.chess.move(mv);if(!m)return;
  my.sel=null;my.last=m;my.arrows=[];my.hint='';
  if(my.kind==='practice'){render();practiceAfterUser();return}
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

/* ---------- mashq (Stockfish) ---------- */
$('#pStart').onclick=()=>{
  stopGame();GS=newGS('practice');GS.lvl=+$('#pLevel').value;
  let c=$('#pColor').value;GS.me=c==='r'?(Math.random()<.5?'w':'b'):c;
  show('game');$('#endOv').hidden=true;GS.g=null;tickT=setInterval(tick,500);
  render();if(GS.me==='b')practiceEngine();
};
function practiceEnd(){
  const ch=GS.chess;if(!ch.game_over())return false;GS.over=true;GS.showEnd=true;
  if(ch.in_checkmate()){const won=ch.turn()!==GS.me;GS.endT=won?'Siz yutdingiz!':'Stockfish yutdi';GS.endS='Mat'}
  else{GS.endT='Durang';GS.endS=ch.in_stalemate()?'Pat':ch.in_threefold_repetition()?'Uch marta takrorlanish':ch.insufficient_material()?'Donalar yetarli emas':'50 yurish qoidasi'}
  status(GS.endT,GS.endS);render();return true;
}
function practiceAfterUser(){if(practiceEnd())return;practiceEngine()}
async function practiceEngine(){
  const my=GS;my.busy=true;render();const L=LV[my.lvl];
  const an=await analyze(my.chess.fen(),{multipv:1,skill:L.skill,t:L.t});
  if(my!==GS||my.over)return;
  const m=my.chess.move(U(an.best));my.last=m;my.busy=false;
  if(practiceEnd())return;render();
}
function practiceUndo(){
  if(!GS||GS.busy)return;GS.over=false;GS.showEnd=false;$('#endOv').hidden=true;
  GS.chess.undo();if(GS.chess.turn()!==GS.me&&GS.chess.history().length)GS.chess.undo();
  GS.arrows=[];GS.hint='';GS.sel=null;GS.view=null;render();
  if(GS.chess.turn()!==GS.me)practiceEngine();
}
/* maslahatchi (faqat admin; reytingli o'yinlarda o'chiq) */
$('#hintBtn').onclick=async()=>{
  if(!GS||!ME||!ME.is_admin)return;
  if(GS.kind==='live'&&(!GS.g||GS.g.rated))return;
  const my=GS,ch=pos(),fen=ch.fen();my.hint='Tahlil qilyapman...';render();
  const an=await analyze(fen,{multipv:3,skill:20,t:900});
  if(my!==GS)return;
  const cols=['#138a8c','#5aa9c9','#9bbbc6'];
  my.arrows=an.lines.slice(0,3).map((l,i)=>({...U(l.pv[0]),c:cols[i],w:i?.14:.22,o:i?.6:.9}));
  const s=an.lines.map(l=>pvSan(fen,l.pv,1)[0]);
  my.hint=`Eng yaxshi yurish: ${s[0]} (baho ${fmtEv(an.lines[0])}). Boshqa variantlar: ${s.slice(1).join(', ')}.\n\n${explain(fen,an.lines[0].pv[0],an)}`;
  render();
};

/* ---------- reyting ---------- */
async function loadTop(){
  if(!hasSrv){$('#topTable').innerHTML='<p class="mute">Server ulanmagan.</p>';return}
  const {data,error}=await sb.from('profiles').select('username,rating,games,wins,losses,draws').eq('banned',false).order('rating',{ascending:false}).limit(50);
  if(error){$('#topTable').innerHTML='<p class="mute">Yuklab bo\'lmadi.</p>';return}
  $('#topTable').innerHTML=`<table><tr><th>#</th><th>O'yinchi</th><th class="num">Reyting</th><th class="num">O'yin</th><th class="num">Y/D/Yu</th></tr>${(data||[]).map((p,i)=>`<tr><td>${i+1}</td><td><a href="#/u/${encodeURIComponent(p.username)}">${esc(p.username)}</a></td><td class="num"><b>${p.rating}</b></td><td class="num">${p.games}</td><td class="num">${p.wins}/${p.draws}/${p.losses}</td></tr>`).join('')}</table>`;
}
/* ---------- profil ---------- */
async function loadProfile(name){
  const c=$('#profCard'),gl=$('#profGames');c.innerHTML='<p class="mute">Yuklanmoqda</p>';gl.innerHTML='';
  if(!hasSrv){c.innerHTML='<p class="mute">Server ulanmagan.</p>';return}
  const {data}=await sb.from('profiles').select('*').ilike('username',name).limit(1);
  const p=data&&data[0];if(!p){c.innerHTML="<p>Foydalanuvchi topilmadi.</p>";return}
  const {count}=await sb.from('profiles').select('id',{count:'exact',head:true}).gt('rating',p.rating).eq('banned',false);
  c.innerHTML=`<h1>${esc(p.username)} ${p.is_admin?'<span class="tag adm">admin</span>':''}${p.banned?' <span class="tag ban">bloklangan</span>':''}</h1><p style="font-size:22px;margin:6px 0"><b>${p.rating}</b> <span class="mute">reyting · ${(count||0)+1}-o'rin</span></p><p class="mute" style="margin:0">${p.games} o'yin: ${p.wins} g'alaba, ${p.draws} durang, ${p.losses} mag'lubiyat. ${new Date(p.created_at).toLocaleDateString('uz')} dan beri.</p>`;
  const {data:gs}=await sb.from('games').select('id,white,black,result,reason,rated,tc,moves,updated_at,wdelta,bdelta').or(`white.eq.${p.id},black.eq.${p.id}`).eq('status','finished').order('updated_at',{ascending:false}).limit(30);
  const nm=await names((gs||[]).flatMap(g=>[g.white,g.black]));
  gl.innerHTML=(gs||[]).length?`<table>${gs.map(g=>{const w=g.white===p.id,oid=w?g.black:g.white,r=g.result,res=r==='1/2-1/2'?'D':((r==='1-0')===w?'Y':'Yu'),d=g.wdelta==null?null:(w?g.wdelta:g.bdelta);
    return`<tr><td><span class="tag">${res==='Y'?"G'alaba":res==='D'?'Durang':"Mag'lubiyat"}</span></td><td>${nm[oid]?`<a href="#/u/${encodeURIComponent(nm[oid].username)}">${esc(nm[oid].username)}</a>`:'?'}</td><td>${esc(TCS[g.tc].n)}</td><td class="num">${d==null?'':`<span class="delta ${d>=0?'up':'down'}">${d>=0?'+':''}${d}</span>`}</td><td class="num"><a href="#/g/${g.id}">Ko'rish</a></td></tr>`}).join('')}</table>`:'<p class="mute">Hali tugagan o\'yin yo\'q.</p>';
}
/* ---------- admin ---------- */
async function loadAdmin(){
  try{
    const st=await rpc('admin_stats');
    $('#admStats').innerHTML=[['Foydalanuvchilar',st.users],['Bugun yangi',st.new_users_24h],['O\'yinlar',st.games],['Hozir faol',st.active],['Kutayotgan',st.waiting],['Shikoyatlar',st.reported]].map(([k,v])=>`<div><div style="font:700 26px Sora">${v}</div><div class="mute">${k}</div></div>`).join('');
  }catch(e){toast(errMsg(e))}
  loadAdmUsers();loadAdmGames();
}
async function loadAdmUsers(){
  const q=$('#admQ').value.trim().replace(/[%*]/g,'');
  let r=sb.from('profiles').select('*').order('created_at',{ascending:false}).limit(50);if(q)r=r.ilike('username','*'+q+'*');
  const {data}=await r;
  $('#admUsers').innerHTML=`<table><tr><th>Nom</th><th class="num">Reyting</th><th class="num">O'yin</th><th>Holat</th><th></th></tr>${(data||[]).map(p=>`<tr><td><a href="#/u/${encodeURIComponent(p.username)}">${esc(p.username)}</a></td><td class="num"><input type="number" value="${p.rating}" min="100" max="4000" style="width:84px;min-height:34px" data-r="${p.id}"></td><td class="num">${p.games}</td><td>${p.is_admin?'<span class="tag adm">admin</span> ':''}${p.banned?'<span class="tag ban">bloklangan</span>':''}</td><td><div class="row"><button class="sm" data-sr="${p.id}">Reytingni saqlash</button><button class="sm" data-ban="${p.id}" data-v="${!p.banned}">${p.banned?'Blokdan chiqarish':'Bloklash'}</button><button class="sm" data-adm="${p.id}" data-v="${!p.is_admin}">${p.is_admin?'Adminlikni olish':'Admin qilish'}</button></div></td></tr>`).join('')}</table>`;
  $$('#admUsers [data-sr]').forEach(b=>b.onclick=()=>admDo('admin_set_rating',{p_uid:b.dataset.sr,p_rating:+$(`[data-r="${b.dataset.sr}"]`).value}));
  $$('#admUsers [data-ban]').forEach(b=>b.onclick=()=>admDo('admin_set_banned',{p_uid:b.dataset.ban,p_banned:b.dataset.v==='true'}));
  $$('#admUsers [data-adm]').forEach(b=>b.onclick=()=>admDo('admin_set_admin',{p_uid:b.dataset.adm,p_admin:b.dataset.v==='true'}));
}
async function admDo(fn,args){try{await rpc(fn,args);toast('Bajarildi');loadAdmin()}catch(e){toast(errMsg(e))}}
$('#admGo').onclick=loadAdmUsers;$('#admQ').onkeydown=e=>{if(e.key==='Enter')loadAdmUsers()};
async function loadAdmGames(){
  const sel='id,white,black,result,reason,status,rated,reported,updated_at,moves';
  const [rep,rec]=await Promise.all([sb.from('games').select(sel).eq('reported',true).order('updated_at',{ascending:false}).limit(30),sb.from('games').select(sel).in('status',['finished','void']).order('updated_at',{ascending:false}).limit(20)]);
  const all=[...(rep.data||[]),...(rec.data||[])];const nm=await names(all.flatMap(g=>[g.white,g.black]));
  const row=g=>`<tr><td>${esc((nm[g.white]||{}).username||'?')} – ${esc((nm[g.black]||{}).username||'?')}</td><td>${esc(g.result||g.status)} <span class="mute">${esc(REASON[g.reason]||'')}</span></td><td>${g.rated?'Reytingli':"Do'stona"}</td><td>${ago(g.updated_at)}</td><td><div class="row"><a href="#/g/${g.id}">Ko'rish</a>${g.status==='finished'?`<button class="sm" data-vg="${g.id}">Bekor qilish (reytingni qaytarish)</button>`:''}${g.reported?`<button class="sm" data-dg="${g.id}">Shikoyatni yopish</button>`:''}</div></td></tr>`;
  $('#admReports').innerHTML=(rep.data||[]).length?`<table>${rep.data.map(row).join('')}</table>`:'<p class="mute">Shikoyat yo\'q.</p>';
  $('#admGames').innerHTML=`<table>${(rec.data||[]).map(row).join('')}</table>`;
  $$('#v-admin [data-vg]').forEach(b=>b.onclick=()=>admDo('admin_void_game',{p_id:b.dataset.vg}));
  $$('#v-admin [data-dg]').forEach(b=>b.onclick=()=>admDo('admin_dismiss_report',{p_id:b.dataset.dg}));
}

/* ---------- ishga tushirish ---------- */
(async()=>{
  $('#cfgBanner').hidden=hasSrv;
  await loadMe();
  route();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
})();
