// Kichik kirish serveri (Supabase GoTrue bilan mos): ro'yxatdan o'tish, kirish, tokenni yangilash.
import http from 'node:http';import {AsyncLocalStorage} from 'node:async_hooks';const ALS=new AsyncLocalStorage();import crypto from 'node:crypto';import pg from 'pg';import fs from 'node:fs';import vm from 'node:vm';import webpush from 'web-push';
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server';
const SECRET=process.env.JWT_SECRET;if(!SECRET||SECRET.length<32)throw new Error('JWT_SECRET kamida 32 belgi');
const db=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5});
const b64=b=>Buffer.from(b).toString('base64url');
const sign=p=>{const h=b64(JSON.stringify({alg:'HS256',typ:'JWT'})),c=b64(JSON.stringify(p));return h+'.'+c+'.'+crypto.createHmac('sha256',SECRET).update(h+'.'+c).digest('base64url')};
const verify=t=>{try{const [h,c,s]=t.split('.');const e=crypto.createHmac('sha256',SECRET).update(h+'.'+c).digest('base64url');if(!crypto.timingSafeEqual(Buffer.from(e),Buffer.from(s)))return null;const p=JSON.parse(Buffer.from(c,'base64url'));return p.exp>Date.now()/1000?p:null}catch(e){return null}};
const hash=pw=>new Promise((res,rej)=>{const salt=crypto.randomBytes(16);crypto.scrypt(pw,salt,64,{N:16384},(e,k)=>e?rej(e):res('s1$'+salt.toString('hex')+'$'+k.toString('hex')))});
const check=(pw,h)=>new Promise(res=>{const [,s,k]=String(h).split('$');if(!s||!k)return res(false);crypto.scrypt(pw,Buffer.from(s,'hex'),64,{N:16384},(e,d)=>res(!e&&crypto.timingSafeEqual(d,Buffer.from(k,'hex'))))});
const userObj=u=>({id:u.id,aud:'authenticated',role:'authenticated',email:u.email,app_metadata:{provider:'email',providers:['email']},user_metadata:u.raw_user_meta_data||{},created_at:u.created_at});
async function session(u){const exp=Math.floor(Date.now()/1000)+3600;const rt=crypto.randomBytes(24).toString('base64url');
  // antichit uchun: qaysi IP dan kirganini eslab qolish (faqat admin ko'radi)
  try{const rq=ALS.getStore();if(rq){const ip=String(rq.headers['x-forwarded-for']||rq.socket.remoteAddress||'').split(',')[0].trim();if(ip&&!/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|::ffff:127\.|fc|fd)/.test(ip))await db.query("insert into public.login_ips(uid,ip,ua) values($1,$2,$3) on conflict (uid,ip) do update set at=now(),ua=excluded.ua",[u.id,ip,String(rq.headers['user-agent']||'').slice(0,200)])}}catch(e){}
  await db.query('insert into auth.refresh_tokens(token,user_id) values($1,$2)',[rt,u.id]);
  return{access_token:sign({sub:u.id,role:'authenticated',aud:'authenticated',email:u.email,exp,iat:exp-3600}),token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:rt,user:userObj(u)}}
const body=r=>new Promise(res=>{let d='';r.on('data',c=>{d+=c;if(d.length>1e5)r.destroy()});r.on('end',()=>{try{res(JSON.parse(d||'{}'))}catch(e){res({})}})});
const send=(res,code,obj)=>{res.writeHead(code,{'content-type':'application/json'});res.end(obj==null?'':JSON.stringify(obj))};
const err=(res,code,msg,ec)=>send(res,code,{code,error_code:ec||'error',msg,error:ec||'error',error_description:msg,message:msg});
// oddiy cheklov: bir IP dan daqiqasiga 20 ta urinish
const hits=new Map();setInterval(()=>hits.clear(),60000);
const limited=req=>{const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();const n=(hits.get(ip)||0)+1;hits.set(ip,n);return n>20};

// ---- Face ID / passkey va Google bilan kirish ----
const SITE=String(process.env.SITE_ADDRESS||'localhost');const RPID=SITE.split(':')[0];
const ORIGINS=[...new Set(['https://'+RPID,'https://'+SITE,...String(process.env.EXTRA_ORIGINS||'').split(',').filter(Boolean)])];
const GCID=String(process.env.GOOGLE_CLIENT_ID||'').trim();
await db.query(`create table if not exists auth.passkeys(id text primary key,user_id uuid not null references auth.users on delete cascade,public_key bytea not null,counter bigint not null default 0,transports text[],created_at timestamptz not null default now());
create table if not exists auth.identities(provider text not null,sub text not null,user_id uuid not null references auth.users on delete cascade,email text,created_at timestamptz not null default now(),primary key(provider,sub))`);
const tickets=new Map();setInterval(()=>{const n=Date.now();for(const [k,v] of tickets)if(v.exp<n)tickets.delete(k)},60000);
const newTicket=v=>{const k=crypto.randomBytes(18).toString('base64url');tickets.set(k,{...v,exp:Date.now()+300000});return k};
const takeTicket=k=>{const v=tickets.get(String(k||''));tickets.delete(String(k||''));return v&&v.exp>Date.now()?v:null};
const UNAME=/^[A-Za-z0-9_]{3,20}$/;
async function nameFree(n){const r=await db.query('select 1 from public.profiles where lower(username)=lower($1) union all select 1 from auth.users where email=$2',[n,n.toLowerCase()+'@shaxmat.app']);return !r.rowCount}
async function createUser(username,country){
  const r=await db.query('insert into auth.users(email,password_hash,raw_user_meta_data) values($1,$2,$3) returning *',[username.toLowerCase()+'@shaxmat.app','x$'+crypto.randomBytes(16).toString('hex'),JSON.stringify({username})]);
  if(country&&/^[A-Z]{2}$/.test(country))await db.query('update public.profiles set country=$1 where id=$2',[country,r.rows[0].id]).catch(()=>{});
  return r.rows[0]}
const userById=async id=>(await db.query('select * from auth.users where id=$1',[id])).rows[0];
async function passkeyOptions(b,claims){
  const mode=b.mode;
  if(mode==='login'){const o=await generateAuthenticationOptions({rpID:RPID,userVerification:'preferred'});return{ticket:newTicket({mode,ch:o.challenge}),options:o}}
  let name,uid,exclude=[];
  if(mode==='signup'){name=String(b.username||'');if(!UNAME.test(name))throw[400,"Nom 3-20 ta lotin harfi, raqam yoki _ bo'lishi kerak"];if(!(await nameFree(name)))throw[422,'Bu nom band'];uid=null}
  else if(mode==='add'){if(!claims||!claims.sub)throw[401,'Avval kiring'];uid=claims.sub;const u=await userById(uid);name=(u.raw_user_meta_data||{}).username||u.email.split('@')[0];
    exclude=(await db.query('select id,transports from auth.passkeys where user_id=$1',[uid])).rows.map(r=>({id:r.id,transports:r.transports||undefined}))}
  else throw[400,'mode?'];
  const o=await generateRegistrationOptions({rpName:'Global Chess',rpID:RPID,userName:name,userDisplayName:name,attestationType:'none',excludeCredentials:exclude,authenticatorSelection:{residentKey:'required',userVerification:'preferred'}});
  return{ticket:newTicket({mode,ch:o.challenge,name,uid,country:b.country}),options:o}}
async function passkeyVerify(b){
  const t=takeTicket(b.ticket);if(!t)throw[400,"Vaqt tugadi, qaytadan urinib ko'ring"];const resp=b.response||{};
  if(t.mode==='login'){
    const r=await db.query('select * from auth.passkeys where id=$1',[String(resp.id||'')]);if(!r.rowCount)throw[400,"Bu Face ID kaliti topilmadi. Avval sozlamalarda qo'shing"];const k=r.rows[0];
    const v=await verifyAuthenticationResponse({response:resp,expectedChallenge:t.ch,expectedOrigin:ORIGINS,expectedRPID:RPID,requireUserVerification:false,credential:{id:k.id,publicKey:new Uint8Array(k.public_key),counter:Number(k.counter)}});
    if(!v.verified)throw[400,'Tasdiqlanmadi'];await db.query('update auth.passkeys set counter=$1 where id=$2',[v.authenticationInfo.newCounter,k.id]);
    return session(await userById(k.user_id))}
  const v=await verifyRegistrationResponse({response:resp,expectedChallenge:t.ch,expectedOrigin:ORIGINS,expectedRPID:RPID,requireUserVerification:false});
  if(!v.verified||!v.registrationInfo)throw[400,'Tasdiqlanmadi'];const c=v.registrationInfo.credential;
  let u;if(t.mode==='signup'){if(!(await nameFree(t.name)))throw[422,'Bu nom band'];u=await createUser(t.name,t.country)}else u=await userById(t.uid);
  await db.query('insert into auth.passkeys(id,user_id,public_key,counter,transports) values($1,$2,$3,$4,$5)',[c.id,u.id,Buffer.from(c.publicKey),c.counter||0,c.transports||null]);
  return t.mode==='signup'?session(u):{ok:true}}
let gkeys={at:0,keys:[]};
async function googleKeys(){if(Date.now()-gkeys.at<3600e3&&gkeys.keys.length)return gkeys.keys;const r=await fetch(process.env.GOOGLE_CERTS_URL||'https://www.googleapis.com/oauth2/v3/certs');const j=await r.json();gkeys={at:Date.now(),keys:j.keys||[]};return gkeys.keys}
async function googleVerify(tok){
  const [h,c,s]=String(tok||'').split('.');if(!s)throw[400,"Google javobi noto'g'ri"];
  const hd=JSON.parse(Buffer.from(h,'base64url'));const p=JSON.parse(Buffer.from(c,'base64url'));
  let jwk=(await googleKeys()).find(k=>k.kid===hd.kid);if(!jwk){gkeys.at=0;jwk=(await googleKeys()).find(k=>k.kid===hd.kid)}if(!jwk)throw[400,'Google kaliti topilmadi'];
  const ok=crypto.verify('RSA-SHA256',Buffer.from(h+'.'+c),crypto.createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url'));
  if(!ok||p.aud!==GCID||!['accounts.google.com','https://accounts.google.com'].includes(p.iss)||p.exp<Date.now()/1000)throw[400,'Google tasdiqlamadi'];
  return p}
async function google(b,claims){
  if(!GCID)throw[400,'Google kirish hali sozlanmagan'];
  const g=b.credential?await googleVerify(b.credential):null;let t=null;
  if(!g){t=takeTicket(b.ticket);if(!t||t.mode!=='google')throw[400,"Vaqt tugadi, qaytadan urinib ko'ring"]}
  const sub=g?g.sub:t.sub,email=g?g.email:t.email;
  const ex=await db.query("select user_id from auth.identities where provider='google' and sub=$1",[sub]);
  if(b.link){if(!claims||!claims.sub)throw[401,'Avval kiring'];if(ex.rowCount&&ex.rows[0].user_id!==claims.sub)throw[422,'Bu Google hisob boshqa foydalanuvchiga ulangan'];
    await db.query("insert into auth.identities(provider,sub,user_id,email) values('google',$1,$2,$3) on conflict do nothing",[sub,claims.sub,email]);return{ok:true}}
  if(ex.rowCount)return session(await userById(ex.rows[0].user_id));
  const name=String(b.username||'');
  if(!name){const sug=String((email||'').split('@')[0]).replace(/[^A-Za-z0-9_]/g,'').slice(0,20);return{need_username:true,ticket:newTicket({mode:'google',sub,email}),suggest:sug.length>=3?sug:''}}
  if(!UNAME.test(name))throw[400,"Nom 3-20 ta lotin harfi, raqam yoki _ bo'lishi kerak"];
  if(!(await nameFree(name))){return{need_username:true,ticket:newTicket({mode:'google',sub,email}),error:'Bu nom band'}}
  const u=await createUser(name,b.country);await db.query("insert into auth.identities(provider,sub,user_id,email) values('google',$1,$2,$3)",[sub,u.id,email]);
  return session(u)}
async function methods(_,claims){if(!claims||!claims.sub)throw[401,'Avval kiring'];
  const [a,b,c]=await Promise.all([db.query('select count(*)::int n from auth.passkeys where user_id=$1',[claims.sub]),db.query("select email from auth.identities where provider='google' and user_id=$1",[claims.sub]),db.query('select password_hash from auth.users where id=$1',[claims.sub])]);
  return{password:String((c.rows[0]||{}).password_hash||'').startsWith('s1$'),passkeys:a.rows[0].n,google:b.rows.map(r=>r.email)}}
// ---- ovozli chat uchun TURN (coturn) vaqtinchalik paroli ----
async function turnCreds(_,claims){if(!claims||!claims.sub)throw[401,'Avval kiring'];
  const sec=String(process.env.TURN_SECRET||''),port=String(process.env.TURN_PORT||'3478');const ice=[{urls:['stun:'+RPID+':'+port]}];
  if(sec){const username=(Math.floor(Date.now()/1000)+6*3600)+':'+claims.sub;const credential=crypto.createHmac('sha1',sec).update(username).digest('base64');
    ice.push({urls:['turn:'+RPID+':'+port+'?transport=udp','turn:'+RPID+':'+port+'?transport=tcp'],username,credential})}
  return{iceServers:sec?ice:[]}}
// ---- parol: o'zi almashtirish va admin tomonidan yangilash ----
async function setPassword(b,claims){if(!claims||!claims.sub)throw[401,'Avval kiring'];
  const pw=String(b.password||'');if(pw.length<6)throw[422,'Parol kamida 6 belgi'];
  const r=await db.query('select password_hash from auth.users where id=$1',[claims.sub]);if(!r.rowCount)throw[404,'Foydalanuvchi topilmadi'];
  const h=String(r.rows[0].password_hash||'');if(h.startsWith('s1$')&&!(await check(String(b.old||''),h)))throw[400,"Eski parol noto'g'ri"];
  await db.query('update auth.users set password_hash=$2 where id=$1',[claims.sub,await hash(pw)]);return{ok:true}}
async function adminPassword(b,claims){if(!claims||!claims.sub)throw[401,'Avval kiring'];
  const a=await db.query('select 1 from public.profiles where id=$1 and is_admin and not banned',[claims.sub]);if(!a.rowCount)throw[403,'Faqat admin uchun'];
  const pw=String(b.password||'');if(pw.length<6)throw[422,'Parol kamida 6 belgi'];
  const r=await db.query('update auth.users set password_hash=$2 where id=$1::uuid returning id',[String(b.user_id||''),await hash(pw)]).catch(()=>({rowCount:0}));if(!r.rowCount)throw[404,'Foydalanuvchi topilmadi'];
  await db.query('delete from auth.refresh_tokens where user_id=$1',[r.rows[0].id]);return{ok:true}}
// ---- Web Push (telefon bildirishnomalari) ----
await db.query(`create table if not exists auth.push_subs(endpoint text primary key,user_id uuid not null references auth.users on delete cascade,p256dh text not null,auth text not null,created_at timestamptz not null default now());
create table if not exists auth.kv(k text primary key,v text not null)`);
let VAPID=(await db.query("select v from auth.kv where k='vapid'")).rows[0];
if(!VAPID){const k=webpush.generateVAPIDKeys();await db.query("insert into auth.kv(k,v) values('vapid',$1) on conflict do nothing",[JSON.stringify(k)]);VAPID=(await db.query("select v from auth.kv where k='vapid'")).rows[0]}
VAPID=JSON.parse(VAPID.v);webpush.setVapidDetails('mailto:admin@'+RPID.replace(/^localhost$/,'example.com'),VAPID.publicKey,VAPID.privateKey);
async function pushKey(){return{key:VAPID.publicKey}}
async function pushSub(b,claims){if(!claims||!claims.sub)throw[401,'Avval kiring'];const e=String(b.endpoint||''),k=b.keys||{};
  if(!/^https:\/\//.test(e)||!k.p256dh||!k.auth||e.length>1000)throw[422,"Obuna noto'g'ri"];
  await db.query('insert into auth.push_subs(endpoint,user_id,p256dh,auth) values($1,$2,$3,$4) on conflict(endpoint) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth',[e,claims.sub,String(k.p256dh),String(k.auth)]);
  const n=await db.query('select count(*)::int n from auth.push_subs where user_id=$1',[claims.sub]);if(n.rows[0].n>10)await db.query('delete from auth.push_subs where endpoint in (select endpoint from auth.push_subs where user_id=$1 order by created_at limit $2)',[claims.sub,n.rows[0].n-10]);
  return{ok:true}}
async function pushUnsub(b,claims){if(!claims||!claims.sub)throw[401,'Avval kiring'];await db.query('delete from auth.push_subs where endpoint=$1 and user_id=$2',[String(b.endpoint||''),claims.sub]);return{ok:true}}
let tgSay=null;
const SITEURL='https://'+RPID;
setInterval(async()=>{try{
  const r=await db.query('select o.id,o.uid,o.body,l.chat_id from public.tg_outbox o left join public.tg_links l on l.uid=o.uid and l.enabled where o.sent_at is null order by o.id limit 25');
  for(const x of r.rows){await db.query('update public.tg_outbox set sent_at=now() where id=$1',[x.id]);
    if(x.chat_id&&tgSay){await tgSay(x.chat_id,x.body+'\n\n'+SITEURL);await new Promise(r=>setTimeout(r,60))}
    const subs=await db.query('select * from auth.push_subs where user_id=$1',[x.uid]);
    for(const sb of subs.rows){try{await webpush.sendNotification({endpoint:sb.endpoint,keys:{p256dh:sb.p256dh,auth:sb.auth}},JSON.stringify({title:'Global Chess',body:x.body,url:SITEURL+'/'}),{TTL:3600})}
      catch(e){if(e.statusCode===404||e.statusCode===410)await db.query('delete from auth.push_subs where endpoint=$1',[sb.endpoint])}}}
  await db.query("delete from public.tg_outbox where created_at<now()-interval '3 days'")}catch(e){}},4000);
setInterval(()=>db.query('select public.tg_tour_remind()').catch(()=>{}),60000);

// ---- Onlayn shashka: yurishlar serverda tekshiriladi ----
let CK=null;try{const ctx={window:{}};vm.runInNewContext(fs.readFileSync(new URL('./checkers.js',import.meta.url),'utf8'),ctx);CK=ctx.window.SHX_CHECKERS._t}catch(e){console.log('checkers.js topilmadi:',e.message)}
const CKTC=[[3,2],[5,3],[10,5],[15,10]];
async function ckTx(fn){const c=await db.connect();try{await c.query('begin');const r=await fn(c);await c.query('commit');return r}catch(e){await c.query('rollback').catch(()=>{});throw e}finally{c.release()}}
async function ckUser(claims){if(!claims||!claims.sub)throw[401,'Avval kiring'];const r=await db.query('select id,username,banned from public.profiles where id=$1',[claims.sub]);if(!r.rowCount)throw[401,'Profil topilmadi'];if(r.rows[0].banned)throw[403,'Hisobingiz bloklangan'];return r.rows[0]}
const ckGet=async(c,id)=>{if(!/^[0-9a-f-]{36}$/i.test(String(id||'')))throw[404,"O'yin topilmadi"];const r=await c.query('select * from public.ck_games where id=$1 for update',[id]);if(!r.rowCount)throw[404,"O'yin topilmadi"];return r.rows[0]};
async function ckFinish(c,g,result,reason,wt,bt){let wd=0,bd=0;
  if(g.rated&&g.white&&g.black){const w=(await c.query('select ck_rating r,ck_games n from public.profiles where id=$1 for update',[g.white])).rows[0],b=(await c.query('select ck_rating r,ck_games n from public.profiles where id=$1 for update',[g.black])).rows[0];
    const sw=result==='1-0'?1:result==='0-1'?0:.5,ew=1/(1+10**((b.r-w.r)/400));wd=Math.round((w.n<20?40:24)*(sw-ew));bd=Math.round((b.n<20?40:24)*((1-sw)-(1-ew)));
    await c.query('update public.profiles set ck_rating=greatest(100,ck_rating+$2),ck_games=ck_games+1,ck_wins=ck_wins+$3 where id=$1',[g.white,wd,sw===1?1:0]);
    await c.query('update public.profiles set ck_rating=greatest(100,ck_rating+$2),ck_games=ck_games+1,ck_wins=ck_wins+$3 where id=$1',[g.black,bd,sw===0?1:0])}
  return (await c.query("update public.ck_games set status='finished',result=$2,reason=$3,wdelta=$4,bdelta=$5,draw_by=null,wtime=$6,btime=$7,updated_at=now() where id=$1 returning *",[g.id,result,reason,wd,bd,wt??g.wtime,bt??g.btime])).rows[0]}
function ckLeft(g){const now=Date.now();if(g.status!=='active'||!g.last_move_at)return{w:g.wtime,b:g.btime};const el=now-new Date(g.last_move_at).getTime();return g.turn===1?{w:g.wtime-el,b:g.btime}:{w:g.wtime,b:g.btime-el}}
async function ckCheckTime(c,g){if(g.status!=='active')return g;
  if(!g.last_move_at){if(Date.now()-new Date(g.updated_at).getTime()>90000)return (await c.query("update public.ck_games set status='void',reason='nostart',updated_at=now() where id=$1 returning *",[g.id])).rows[0];return g}
  const l=ckLeft(g);if(g.turn===1&&l.w<=0)return ckFinish(c,g,'0-1','timeout',0,g.btime);if(g.turn===-1&&l.b<=0)return ckFinish(c,g,'1-0','timeout',g.wtime,0);return g}
async function ckNew(c,u,tc,rated,color){
  const act=await c.query("select * from public.ck_games where status='active' and $1 in (white,black) limit 1",[u.id]);if(act.rowCount)return act.rows[0];
  await c.query("update public.ck_games set status='void',reason='cancel',updated_at=now() where status='waiting' and creator=$1",[u.id]);
  const [mi,inc]=CKTC[tc]||CKTC[1];const col=color==='w'||color==='b'?color:(Math.random()<.5?'w':'b');const base=mi*60000;
  return (await c.query('insert into public.ck_games(white,black,creator,tc,base_ms,inc_ms,rated,board,wtime,btime) values($1,$2,$3,$4,$5,$6,$7,$8,$5,$5) returning *',[col==='w'?u.id:null,col==='b'?u.id:null,u.id,CKTC[tc]?tc:1,base,inc*1000,!!rated,JSON.stringify(CK.start())])).rows[0]}
async function ckJoinRow(c,g,u){if(g.status!=='waiting')throw[422,"O'yin allaqachon boshlangan"];if(g.creator===u.id)throw[422,"Bu o'zingizning o'yiningiz"];
  const busy=await c.query("select 1 from public.ck_games where status='active' and $1 in (white,black)",[u.id]);if(busy.rowCount)throw[422,"Sizda tugallanmagan shashka o'yini bor"];
  await c.query("update public.ck_games set status='void',reason='cancel' where status='waiting' and creator=$1",[u.id]);
  const r=(await c.query("update public.ck_games set white=coalesce(white,$2),black=coalesce(black,$2),status='active',updated_at=now() where id=$1 returning *",[g.id,u.id])).rows[0];
  await c.query("select public._tg($1,$2,true)",[g.creator,'⛀ '+u.username+" shashka o'yiningizga qo'shildi! Tezroq kiring."]).catch(()=>{});return r}
const CKH={
  '/ck/create':async(b,u)=>ckTx(c=>ckNew(c,u,+b.tc,b.rated!==false,b.color)),
  '/ck/quick':async(b,u)=>ckTx(async c=>{const tc=CKTC[+b.tc]?+b.tc:1;const rated=b.rated!==false;
    const act=await c.query("select * from public.ck_games where status='active' and $1 in (white,black) limit 1",[u.id]);if(act.rowCount)return act.rows[0];
    const w=await c.query("select * from public.ck_games where status='waiting' and tc=$1 and rated=$2 and creator<>$3 and created_at>now()-interval '30 minutes' order by created_at limit 1 for update skip locked",[tc,rated,u.id]);
    return w.rowCount?ckJoinRow(c,w.rows[0],u):ckNew(c,u,tc,rated,'r')}),
  '/ck/join':async(b,u)=>ckTx(async c=>ckJoinRow(c,await ckGet(c,b.id),u)),
  '/ck/move':async(b,u)=>ckTx(async c=>{let g=await ckGet(c,b.id);g=await ckCheckTime(c,g);if(g.status!=='active')return g;
    const side=g.white===u.id?1:g.black===u.id?-1:0;if(!side)throw[403,"Siz bu o'yinda emassiz"];if(g.turn!==side)throw[422,'Hozir raqib navbati'];
    const path=Array.isArray(b.path)?b.path.map(Number):[];const ms=CK.moves(g.board,side);const m=ms.find(x=>x.path.join()===path.join());if(!m)throw[422,"Noto'g'ri yurish"];
    const moved=g.board[m.path[0]];const nb=CK.apply(g.board,m);const l=ckLeft(g);let wt=l.w,bt=l.b;if(g.last_move_at){if(side===1)wt+=g.inc_ms;else bt+=g.inc_ms}
    const quiet=(m.caps.length||!CK.isK(moved))?0:g.quiet+1;
    g=(await c.query('update public.ck_games set board=$2,turn=$3,moves=array_append(moves,$4),wtime=$5,btime=$6,last_move_at=now(),quiet=$7,draw_by=null,updated_at=now() where id=$1 returning *',[g.id,JSON.stringify(nb),-side,CK.mtxt(m),Math.round(wt),Math.round(bt),quiet])).rows[0];
    if(!CK.moves(nb,-side).length)return ckFinish(c,g,side===1?'1-0':'0-1','nomoves');
    if(quiet>=30)return ckFinish(c,g,'1/2-1/2','quiet');return g}),
  '/ck/resign':async(b,u)=>ckTx(async c=>{const g=await ckGet(c,b.id);
    if(g.status==='waiting'){if(g.creator!==u.id)throw[403,'Faqat yaratuvchi bekor qiladi'];return (await c.query("update public.ck_games set status='void',reason='cancel',updated_at=now() where id=$1 returning *",[g.id])).rows[0]}
    if(g.status!=='active')return g;const side=g.white===u.id?1:g.black===u.id?-1:0;if(!side)throw[403,"Siz bu o'yinda emassiz"];
    if(!g.last_move_at||g.moves.length<2)return (await c.query("update public.ck_games set status='void',reason='abort',updated_at=now() where id=$1 returning *",[g.id])).rows[0];
    const l=ckLeft(g);return ckFinish(c,g,side===1?'0-1':'1-0','resign',Math.round(l.w),Math.round(l.b))}),
  '/ck/draw':async(b,u)=>ckTx(async c=>{const g=await ckGet(c,b.id);if(g.status!=='active')return g;if(g.white!==u.id&&g.black!==u.id)throw[403,"Siz bu o'yinda emassiz"];
    if(b.act==='accept'){if(!g.draw_by||g.draw_by===u.id)throw[422,'Durang taklifi yo\'q'];const l=ckLeft(g);return ckFinish(c,g,'1/2-1/2','agreement',Math.round(l.w),Math.round(l.b))}
    return (await c.query('update public.ck_games set draw_by=$2,updated_at=now() where id=$1 returning *',[g.id,b.act==='offer'?u.id:null])).rows[0]}),
  '/ck/flag':async(b,u)=>ckTx(async c=>ckCheckTime(c,await ckGet(c,b.id))),
};
const ckHits=new Map();setInterval(()=>ckHits.clear(),60000);

http.createServer(async(req,res)=>{ALS.enterWith(req);
  const u=new URL(req.url,'http://x');const p=u.pathname.replace(/^\/auth\/v1/,'');
  try{
    if(p==='/health')return send(res,200,{ok:true});
    if(p==='/signup'&&req.method==='POST'){
      if(limited(req))return err(res,429,"Juda ko'p urinish, bir daqiqadan keyin qayta urinib ko'ring",'over_request_rate_limit');
      const b=await body(req);const email=String(b.email||'').toLowerCase().trim();const pw=String(b.password||'');
      if(!/^[^@\s]+@[^@\s]+$/.test(email))return err(res,400,'Noto\'g\'ri email','validation_failed');
      if(pw.length<6)return err(res,422,'Parol kamida 6 belgi','weak_password');
      const ex=await db.query('select 1 from auth.users where email=$1',[email]);if(ex.rowCount)return err(res,422,'User already registered','user_already_exists');
      let r;try{r=await db.query('insert into auth.users(email,password_hash,raw_user_meta_data) values($1,$2,$3) returning *',[email,await hash(pw),JSON.stringify(b.data||{})])}
      catch(e){return err(res,500,'Database error saving new user','unexpected_failure')}
      return send(res,200,await session(r.rows[0]))}
    if(p==='/token'&&req.method==='POST'){
      const gt=u.searchParams.get('grant_type');const b=await body(req);
      if(gt==='password'){
        if(limited(req))return err(res,429,"Juda ko'p urinish, bir daqiqadan keyin qayta urinib ko'ring",'over_request_rate_limit');
        const r=await db.query('select * from auth.users where email=$1',[String(b.email||'').toLowerCase().trim()]);
        if(!r.rowCount||!(await check(String(b.password||''),r.rows[0].password_hash)))return err(res,400,'Invalid login credentials','invalid_credentials');
        return send(res,200,await session(r.rows[0]))}
      if(gt==='refresh_token'){
        const r=await db.query('delete from auth.refresh_tokens where token=$1 returning user_id',[String(b.refresh_token||'')]);
        if(!r.rowCount)return err(res,400,'Invalid Refresh Token','refresh_token_not_found');
        const x=await db.query('select * from auth.users where id=$1',[r.rows[0].user_id]);if(!x.rowCount)return err(res,400,'User not found','user_not_found');
        return send(res,200,await session(x.rows[0]))}
      return err(res,400,'Unsupported grant type','validation_failed')}
    const claims=verify((req.headers.authorization||'').replace(/^Bearer /,''));
    if(CKH[p]&&req.method==='POST'){const k=(claims&&claims.sub)||'x';const n=(ckHits.get(k)||0)+1;ckHits.set(k,n);if(n>240)return err(res,429,'Juda tez','over_request_rate_limit');
      if(!CK)return err(res,503,'Shashka serveri tayyor emas','unavailable');
      try{const u=await ckUser(claims);return send(res,200,await CKH[p](await body(req),u))}catch(e){if(Array.isArray(e))return err(res,e[0],e[1],'ck_error');console.error(e);return err(res,400,'Xatolik: '+(e.message||e),'ck_error')}}
    const ext={'/passkey/options':passkeyOptions,'/passkey/verify':passkeyVerify,'/google':google,'/methods':methods,'/turn':turnCreds,'/password':setPassword,'/admin/password':adminPassword,'/push/key':pushKey,'/push/subscribe':pushSub,'/push/unsubscribe':pushUnsub}[p];
    if(ext&&(req.method==='POST'||p==='/methods'||p==='/turn'||p==='/push/key')){
      if(limited(req))return err(res,429,"Juda ko'p urinish, bir daqiqadan keyin qayta urinib ko'ring",'over_request_rate_limit');
      try{return send(res,200,await ext(req.method==='POST'?await body(req):{},claims))}
      catch(e){if(Array.isArray(e))return err(res,e[0],e[1],'auth_error');console.error(e);return err(res,400,"Tasdiqlab bo'lmadi: "+(e.message||e),'auth_error')}}
    if(p==='/user'&&req.method==='GET'){if(!claims||!claims.sub)return err(res,401,'Invalid JWT','bad_jwt');const r=await db.query('select * from auth.users where id=$1',[claims.sub]);if(!r.rowCount)return err(res,404,'User not found','user_not_found');return send(res,200,userObj(r.rows[0]))}
    if(p==='/logout'){if(claims&&claims.sub)await db.query('delete from auth.refresh_tokens where user_id=$1',[claims.sub]);res.writeHead(204);return res.end()}
    return err(res,404,'Not found','not_found');
  }catch(e){console.error(e);err(res,500,'Server xatosi','unexpected_failure')}
}).listen(9999,'0.0.0.0',()=>console.log('auth :9999'));

// ---- Telegram bot: bildirishnomalar (TELEGRAM_BOT_TOKEN bo'lsa ishlaydi) ----
const TG=String(process.env.TELEGRAM_BOT_TOKEN||'').trim();
if(TG){
  const api=async(m,b)=>{const r=await fetch(`${process.env.TELEGRAM_API||'https://api.telegram.org'}/bot${TG}/${m}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{}),signal:AbortSignal.timeout(40000)});return r.json()};
  const site='https://'+RPID;
  const say=(chat,text)=>api('sendMessage',{chat_id:chat,text,disable_web_page_preview:true}).catch(()=>{});
  (async()=>{try{const me=await api('getMe');if(me.ok){await db.query("insert into public.app_settings(key,value,updated_at) values('tg_bot',$1,now()) on conflict(key) do update set value=excluded.value,updated_at=now()",[me.result.username]);console.log('Telegram bot:',me.result.username)}else console.log('Telegram token xato:',me.description)}catch(e){console.log('Telegram ulanmadi:',e.message)}})();
  let off=0;
  const poll=async()=>{for(;;){try{const r=await api('getUpdates',{offset:off,timeout:30,allowed_updates:['message']});
    for(const u of (r.result||[])){off=u.update_id+1;const m=u.message;if(!m||!m.text||!m.chat||m.chat.type!=='private')continue;const t=m.text.trim(),chat=m.chat.id;
      const st=t.match(/^\/start\s+([a-f0-9]{18})$/);
      if(st){const c=await db.query("delete from public.tg_codes where code=$1 and created_at>now()-interval '1 hour' returning uid",[st[1]]);
        if(!c.rowCount){await say(chat,"Havola eskirgan. Saytda Sozlamalar → Telegram bo'limidan qaytadan bosing.");continue}
        await db.query('delete from public.tg_links where chat_id=$1',[chat]);
        await db.query('insert into public.tg_links(uid,chat_id,enabled) values($1,$2,true) on conflict(uid) do update set chat_id=excluded.chat_id,enabled=true',[c.rows[0].uid,chat]);
        const n=await db.query('select username from public.profiles where id=$1',[c.rows[0].uid]);
        await say(chat,`✅ Global Chess hisobingiz ulandi: ${n.rows[0]?.username||''}\n\nEndi bu yerga xabarlar keladi: yangi xabar, do'stlik so'rovi, o'yiningizga kimdir qo'shilganda, turnirlar va eslatmalar.\n\nO'chirish: /stop  ·  Yoqish: /on\n${site}`);continue}
      if(t==='/stop'){await db.query('update public.tg_links set enabled=false where chat_id=$1',[chat]);await say(chat,"🔕 Bildirishnomalar o'chirildi. Qayta yoqish: /on");continue}
      if(t==='/on'){const r2=await db.query('update public.tg_links set enabled=true where chat_id=$1',[chat]);await say(chat,r2.rowCount?'🔔 Bildirishnomalar yoqildi.':"Hisob ulanmagan. Saytda Sozlamalar → Telegram bo'limidan ulang.");continue}
      await say(chat,`♟ Global Chess boti.\nHisobingizni ulash uchun saytga kiring: Sozlamalar → Telegram.\n${site}`)}
  }catch(e){await new Promise(r=>setTimeout(r,5000))}}};
  poll();
  tgSay=say;
}
