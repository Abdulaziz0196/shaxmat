// Kichik kirish serveri (Supabase GoTrue bilan mos): ro'yxatdan o'tish, kirish, tokenni yangilash.
import http from 'node:http';import crypto from 'node:crypto';import pg from 'pg';
const SECRET=process.env.JWT_SECRET;if(!SECRET||SECRET.length<32)throw new Error('JWT_SECRET kamida 32 belgi');
const db=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5});
const b64=b=>Buffer.from(b).toString('base64url');
const sign=p=>{const h=b64(JSON.stringify({alg:'HS256',typ:'JWT'})),c=b64(JSON.stringify(p));return h+'.'+c+'.'+crypto.createHmac('sha256',SECRET).update(h+'.'+c).digest('base64url')};
const verify=t=>{try{const [h,c,s]=t.split('.');const e=crypto.createHmac('sha256',SECRET).update(h+'.'+c).digest('base64url');if(!crypto.timingSafeEqual(Buffer.from(e),Buffer.from(s)))return null;const p=JSON.parse(Buffer.from(c,'base64url'));return p.exp>Date.now()/1000?p:null}catch(e){return null}};
const hash=pw=>new Promise((res,rej)=>{const salt=crypto.randomBytes(16);crypto.scrypt(pw,salt,64,{N:16384},(e,k)=>e?rej(e):res('s1$'+salt.toString('hex')+'$'+k.toString('hex')))});
const check=(pw,h)=>new Promise(res=>{const [,s,k]=String(h).split('$');if(!s||!k)return res(false);crypto.scrypt(pw,Buffer.from(s,'hex'),64,{N:16384},(e,d)=>res(!e&&crypto.timingSafeEqual(d,Buffer.from(k,'hex'))))});
const userObj=u=>({id:u.id,aud:'authenticated',role:'authenticated',email:u.email,app_metadata:{provider:'email',providers:['email']},user_metadata:u.raw_user_meta_data||{},created_at:u.created_at});
async function session(u){const exp=Math.floor(Date.now()/1000)+3600;const rt=crypto.randomBytes(24).toString('base64url');
  await db.query('insert into auth.refresh_tokens(token,user_id) values($1,$2)',[rt,u.id]);
  return{access_token:sign({sub:u.id,role:'authenticated',aud:'authenticated',email:u.email,exp,iat:exp-3600}),token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:rt,user:userObj(u)}}
const body=r=>new Promise(res=>{let d='';r.on('data',c=>{d+=c;if(d.length>1e5)r.destroy()});r.on('end',()=>{try{res(JSON.parse(d||'{}'))}catch(e){res({})}})});
const send=(res,code,obj)=>{res.writeHead(code,{'content-type':'application/json'});res.end(obj==null?'':JSON.stringify(obj))};
const err=(res,code,msg,ec)=>send(res,code,{code,error_code:ec||'error',msg,error:ec||'error',error_description:msg,message:msg});
// oddiy cheklov: bir IP dan daqiqasiga 20 ta urinish
const hits=new Map();setInterval(()=>hits.clear(),60000);
const limited=req=>{const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();const n=(hits.get(ip)||0)+1;hits.set(ip,n);return n>20};
http.createServer(async(req,res)=>{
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
    if(p==='/user'&&req.method==='GET'){if(!claims||!claims.sub)return err(res,401,'Invalid JWT','bad_jwt');const r=await db.query('select * from auth.users where id=$1',[claims.sub]);if(!r.rowCount)return err(res,404,'User not found','user_not_found');return send(res,200,userObj(r.rows[0]))}
    if(p==='/logout'){if(claims&&claims.sub)await db.query('delete from auth.refresh_tokens where user_id=$1',[claims.sub]);res.writeHead(204);return res.end()}
    return err(res,404,'Not found','not_found');
  }catch(e){console.error(e);err(res,500,'Server xatosi','unexpected_failure')}
}).listen(9999,'0.0.0.0',()=>console.log('auth :9999'));
