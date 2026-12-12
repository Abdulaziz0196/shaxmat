/* Shashka (rus qoidalari): majburiy urish, orqaga urish, uchuvchi damka, urish davomida damkaga aylanish. */
(()=>{'use strict';
const W=1,WK=2,B=-1,BK=-2;
const side=p=>p>0?1:p<0?-1:0, isK=p=>p===2||p===-2;
const DIRS=[[-1,-1],[-1,1],[1,-1],[1,1]];
const on=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
function start(){const b=new Array(64).fill(0);for(let r=0;r<8;r++)for(let c=0;c<8;c++)if((r+c)%2===1){if(r<3)b[r*8+c]=B;else if(r>4)b[r*8+c]=W}return b}
// oq yuqoriga (r kamayadi), qora pastga
const fwd=s=>s===1?-1:1, lastRow=s=>s===1?0:7;
function caps(b,sq,p,taken,out,path,capl){
  const r=sq>>3,c=sq&7,s=side(p);let found=false;
  for(const [dr,dc] of DIRS){
    if(isK(p)){let rr=r+dr,cc=c+dc;while(on(rr,cc)&&b[rr*8+cc]===0){rr+=dr;cc+=dc}
      if(!on(rr,cc))continue;const m=rr*8+cc;if(side(b[m])!==-s||taken.includes(m))continue;
      let lr=rr+dr,lc=cc+dc;const lands=[];while(on(lr,lc)&&b[lr*8+lc]===0){lands.push(lr*8+lc);lr+=dr;lc+=dc}
      if(!lands.length)continue;found=true;
      const cont=lands.filter(l=>{const t=[];return caps(b,l,p,taken.concat(m),t,[l],[]),t.length>0});
      for(const l of (cont.length?cont:lands)){const sub=[];caps(b,l,p,taken.concat(m),sub,path.concat(l),capl.concat(m));if(!sub.length||!cont.length)out.push({path:path.concat(l),caps:capl.concat(m),k:true});else out.push(...sub)}
    }else{const rr=r+dr,cc=c+dc,lr=r+2*dr,lc=c+2*dc;if(!on(lr,lc))continue;const m=rr*8+cc,l=lr*8+lc;
      if(side(b[m])!==-s||taken.includes(m)||b[l]!==0)continue;found=true;
      const np=lr===lastRow(s)?p*2:p;const sub=[];caps(b,l,np,taken.concat(m),sub,path.concat(l),capl.concat(m));
      if(sub.length)out.push(...sub);else out.push({path:path.concat(l),caps:capl.concat(m)})}
  }
  return found;
}
function moves(b,s){
  const cs=[],qs=[];
  for(let sq=0;sq<64;sq++){const p=b[sq];if(side(p)!==s)continue;
    // urish paytida dona o'z joyini bo'shatadi
    const bb=b.slice();bb[sq]=0;const o=[];caps(bb,sq,p,[],o,[sq],[]);cs.push(...o);
    if(cs.length)continue;
    const r=sq>>3,c=sq&7;
    for(const [dr,dc] of DIRS){if(isK(p)){let rr=r+dr,cc=c+dc;while(on(rr,cc)&&b[rr*8+cc]===0){qs.push({path:[sq,rr*8+cc],caps:[]});rr+=dr;cc+=dc}}
      else if(dr===fwd(s)){const rr=r+dr,cc=c+dc;if(on(rr,cc)&&b[rr*8+cc]===0)qs.push({path:[sq,rr*8+cc],caps:[]})}}
  }
  return cs.length?cs:qs;
}
function apply(b,m){const n=b.slice();const f=m.path[0],t=m.path[m.path.length-1];let p=n[f];n[f]=0;m.caps.forEach(x=>n[x]=0);
  const s=side(p);if(!isK(p)){for(const q of m.path.slice(1))if((q>>3)===lastRow(s)){p=p*2;break}}n[t]=p;return n}
// baholash
function evalB(b){let v=0;for(let sq=0;sq<64;sq++){const p=b[sq];if(!p)continue;const r=sq>>3,c=sq&7;
  let x=isK(p)?320:100;if(!isK(p))x+=(p>0?(7-r):r)*4;if(c>1&&c<6&&r>1&&r<6)x+=6;if(!isK(p)&&((p>0&&r===7)||(p<0&&r===0)))x+=8;v+=side(p)*x}return v}
function search(b,s,d,a,be){const ms=moves(b,s);if(!ms.length)return -100000-d;if(d<=0){return s*evalB(b)}
  ms.sort((x,y)=>y.caps.length-x.caps.length);
  for(const m of ms){const v=-search(apply(b,m),-s,d-(ms.length===1?0.5:1),-be,-a);if(v>a)a=v;if(a>=be)break}return a}
function best(b,s,lvl){const ms=moves(b,s);if(!ms.length)return null;if(ms.length===1)return ms[0];
  if(lvl===0&&Math.random()<0.45)return ms[Math.floor(Math.random()*ms.length)];
  const D=[2,4,6][lvl]||4;let bm=null,bv=-1e9;
  for(const m of ms){const v=-search(apply(b,m),-s,D-1,-1e9,-(bv-3))+Math.random()*(lvl===0?30:3);if(v>bv){bv=v;bm=m}}
  return bm;}
const nm=sq=>'abcdefgh'[sq&7]+(8-(sq>>3));
const mtxt=m=>m.path.map(nm).join(m.caps.length?':':'-');

const CROWN='<svg class="ckc" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 8.5l4.6 3.6L12 4l4.9 8.1 4.6-3.6-2 10.5H4.5z"/><rect x="4.5" y="19.6" width="15" height="2.4" rx="1"/></svg>';
// yurishni silliq ko'rsatish: dona yo'l bo'ylab sirpanadi, urilganlar so'nadi
function animMove(el,path,prev){try{if(!el||!path||path.length<2)return;const cell=sq=>el.querySelector(`[data-q="${sq}"]`);
  const dest=cell(path[path.length-1]);const pc=dest&&dest.querySelector('.ckp');if(!pc||!pc.animate)return;const r0=dest.getBoundingClientRect();
  const kf=path.map((sq,i)=>{const r=cell(sq).getBoundingClientRect();const lift=i===0||i===path.length-1?1:1.14;return{transform:`translate(${r.left-r0.left}px,${r.top-r0.top}px) scale(${i===0?1.08:lift})`,zIndex:5}});
  kf[kf.length-1]={transform:'translate(0,0) scale(1)',zIndex:5};const dur=170*(path.length-1)+140;
  pc.style.zIndex=5;pc.animate(kf,{duration:dur,easing:'cubic-bezier(.4,.1,.2,1)'}).onfinish=()=>{pc.style.zIndex='';pc.animate([{transform:'scale(1)'},{transform:'scale(1.07,.93)'},{transform:'scale(1)'}],{duration:180})};
  if(prev){let i=0;for(let sq=0;sq<64;sq++){if(!prev[sq]||sq===path[0])continue;const c=cell(sq);if(!c||c.querySelector('.ckp'))continue;const step=++i;
    const g=document.createElement('span');g.className=`ckp ${prev[sq]>0?'w':'b'}${isK(prev[sq])?' k':''} gone`;g.innerHTML=isK(prev[sq])?CROWN:'';c.appendChild(g);
    const a=g.animate([{opacity:1,transform:'scale(1)'},{opacity:1,transform:'scale(1.15)',filter:'brightness(1.6)'},{opacity:0,transform:'scale(.3) rotate(25deg)'}],{duration:380,delay:170*step,easing:'ease-in',fill:'both'});a.onfinish=()=>g.remove()}}
}catch(e){}}
const THEMES=[['wood',"Yog'och"],['green','Yashil'],['blue',"Ko'k"],['marble','Marmar'],['night','Tun'],['gold','Oltin']];
const PIECES=[['classic','Oq-qora'],['red','Qizil-qora'],['amber','Sariq-jigarrang']];
const getLook=()=>{let t='wood',p='classic';try{t=localStorage.getItem('shx-ckTheme')||t;p=localStorage.getItem('shx-ckPiece')||p}catch(e){}return{t,p}};
function boardCls(){const l=getLook();return`ckb ckt-${l.t} ckp-${l.p}`}
// o: flip, hot(Set), pth([]), last([]), must(Set), sel(sq)
function boardHtml(b,o){o=o||{};const hot=o.hot||new Set(),pth=o.pth||[],last=o.last||[],must=o.must||new Set();let h='';
  for(let i=0;i<64;i++){const sq=o.flip?63-i:i,r=sq>>3,c=sq&7,dark=(r+c)%2===1,p=b[sq];
    const cls=['cq',dark?'d':'l',hot.has(sq)?'hot':'',pth.includes(sq)?'pth':'',last.includes(sq)?'lst':'',must.has(sq)?'must':''].join(' ');
    h+=`<div class="${cls}" data-q="${sq}">${p?`<span class="ckp ${p>0?'w':'b'}${isK(p)?' k':''}${o.sel===sq?' sel':''}">${isK(p)?CROWN:''}</span>`:''}${(o.flip?(c===7):(c===0))?`<i class="cr">${8-r}</i>`:''}${(o.flip?(r===0):(r===7))?`<i class="cf">${'abcdefgh'[c]}</i>`:''}</div>`}
  return h}
function lookPicker(modal,onChange){const l=getLook();
  const mini=(t,p)=>`<div class="ckb ckt-${t} ckp-${p} ckmini">${[1,0,1,0,0,1,0,1,1,0,1,0,0,1,0,1].map((d,i)=>`<div class="cq ${d?'d':'l'}">${d&&i<4?'<span class="ckp b"></span>':d&&i>11?'<span class="ckp w"></span>':''}</div>`).join('')}</div>`;
  modal(`<h3>🎨 Doska va donalar</h3><div class="lab">Doska</div><div class="ckpick" id="ckpT">${THEMES.map(([k,n])=>`<button data-t="${k}" class="${l.t===k?'on':''}">${mini(k,l.p)}<span>${n}</span></button>`).join('')}</div>
    <div class="lab" style="margin-top:12px">Donalar</div><div class="ckpick" id="ckpP">${PIECES.map(([k,n])=>`<button data-p="${k}" class="${l.p===k?'on':''}">${mini(l.t,k)}<span>${n}</span></button>`).join('')}</div>
    <button class="btn gold" data-close style="margin-top:14px;width:100%">Tayyor</button>`,b=>{
    b.querySelectorAll('[data-t]').forEach(x=>x.onclick=()=>{try{localStorage.setItem('shx-ckTheme',x.dataset.t)}catch(e){}lookPicker(modal,onChange);onChange&&onChange()});
    b.querySelectorAll('[data-p]').forEach(x=>x.onclick=()=>{try{localStorage.setItem('shx-ckPiece',x.dataset.p)}catch(e){}lookPicker(modal,onChange);onChange&&onChange()})})}
const LSK='shx-checkers';
function mount(root,opt){
  opt=opt||{};let st=null;
  try{st=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}
  if(!st||!st.b)st={b:start(),turn:1,mode:'bot',lvl:1,me:1,hist:[],log:[],quiet:0,over:''};
  if(opt.mode&&st.mode!==opt.mode){st={b:start(),turn:1,mode:opt.mode,lvl:st.lvl||1,me:1,hist:[],log:[],quiet:0,over:''}}
  let sel=null,prefix=null,busy=false,flip=st.mode==='bot'&&st.me===-1;
  const save=()=>{try{localStorage.setItem(LSK,JSON.stringify(st))}catch(e){}};
  const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  root.innerHTML=`<div class="ck"><div class="ckbar"><div class="seg" id="ckMode"${opt.mode?' hidden':''}><button data-m="bot">🤖 Kompyuter bilan</button><button data-m="two">👥 Ikki kishi</button></div>
    <div class="seg" id="ckLvl"><button data-l="0">Oson</button><button data-l="1">O'rta</button><button data-l="2">Qiyin</button></div></div>
    <div class="ckst"><b id="ckS"></b><small class="mute" id="ckSub"></small></div>
    <div class="${boardCls()}" id="ckB"></div>
    <div class="gbar" id="ckCtl"><button class="gb" id="ckNew">🆕<span>Yangi o'yin</span></button><button class="gb" id="ckUndo">↩<span>Orqaga</span></button><button class="gb" id="ckFlip">⇅<span>Aylantirish</span></button><button class="gb" id="ckLook">🎨<span>Doska</span></button><button class="gb" id="ckRules">📖<span>Qoidalar</span></button></div>
    <div class="card ckl"><b>Yurishlar</b><div id="ckLog" class="mute"></div></div></div>`;
  const $=s=>root.querySelector(s);
  const legal=()=>st.over?[]:moves(st.b,st.turn);
  const human=()=>st.mode==='two'||st.turn===st.me;
  function status(){const who=st.turn===1?'Oq':'Qora';const ms=legal();
    if(st.over){$('#ckS').textContent=st.over;$('#ckSub').textContent="Yangi o'yin boshlash uchun tugmani bosing."}
    else{$('#ckS').textContent=busy?'Kompyuter o\'ylayapti…':`${who} yuradi`;$('#ckSub').textContent=ms.length&&ms[0].caps.length?'Urish majburiy!':st.mode==='bot'?(human()?'Donani tanlang, keyin katakni bosing.':''):''}}
  function draw(){
    const ms=legal();const hot=new Set(),from=new Set(),last=st.last||[];
    ms.forEach(m=>{if(!prefix)from.add(m.path[0]);else if(m.path.slice(0,prefix.length).join()===prefix.join()&&m.path.length>prefix.length)hot.add(m.path[prefix.length])});
    const must=new Set(human()&&!prefix&&ms.length&&ms[0].caps.length?[...from]:[]);
    const h=boardHtml(st.b,{flip,hot,pth:prefix||[],last,must,sel:prefix?prefix[0]:null});$('#ckB').className=boardCls();
    $('#ckB').innerHTML=h;status();
    $('#ckLog').innerHTML=st.log.length?st.log.map((m,i)=>(i%2===0?`<b>${i/2+1}.</b> `:'')+esc(m)).join(' '):'Hali yurish yo\'q';
    $$('#ckMode button').forEach(b=>b.classList.toggle('on',b.dataset.m===st.mode));$$('#ckLvl button').forEach(b=>b.classList.toggle('on',+b.dataset.l===st.lvl));$('#ckLvl').style.display=st.mode==='bot'?'':'none';
    $('#ckUndo').disabled=!st.hist.length||busy;
  }
  const $$=s=>root.querySelectorAll(s);
  function play(m){st.hist.push({b:st.b,turn:st.turn,log:st.log.slice(),quiet:st.quiet,last:st.last});if(st.hist.length>200)st.hist.shift();
    const moved=st.b[m.path[0]];const prevB=st.b;st.b=apply(st.b,m);st.log.push(mtxt(m));st.last=[m.path[0],m.path[m.path.length-1]];
    st.quiet=(m.caps.length||!isK(moved))?0:st.quiet+1;st.turn=-st.turn;sel=null;prefix=null;
    if(opt.beep)opt.beep(m.caps.length?'cap':'move');
    if(!moves(st.b,st.turn).length){const win=-st.turn;st.over=(win===1?'Oq':'Qora')+' yutdi!';if(opt.onEnd)opt.onEnd(st.mode==='bot'?(win===st.me?'win':'loss'):'two')}
    else if(st.quiet>=30)st.over="Durang (30 yurish davomida urish bo'lmadi)";
    save();draw();animMove($('#ckB'),m.path,prevB);if(!st.over&&!human())setTimeout(botMove,350+170*m.path.length)}
  function botMove(){if(st.over||human())return;busy=true;draw();setTimeout(()=>{const m=best(st.b,st.turn,st.lvl);busy=false;if(m)play(m);else draw()},60)}
  $('#ckB').onclick=e=>{const q=e.target.closest('[data-q]');if(!q||busy||st.over||!human())return;const sq=+q.dataset.q;const ms=legal();
    if(prefix){const nx=prefix.concat(sq);const mm=ms.filter(m=>m.path.slice(0,nx.length).join()===nx.join());
      if(mm.length){const full=mm.find(m=>m.path.length===nx.length);if(full&&mm.length===1){play(full);return}
        // bir xil oxirgi katakka boradigan yagona yo'l bo'lsa darhol
        const ends=new Set(mm.map(m=>m.path[m.path.length-1]));if(full&&ends.size===1){play(full);return}
        prefix=nx;draw();return}}
    if(ms.some(m=>m.path[0]===sq)){
      // bitta joyga yagona yurish bo'lsa ham tanlash kerak
      prefix=[sq];draw();return}
    prefix=null;draw();
    if(st.b[sq]&&side(st.b[sq])===st.turn&&ms.length&&ms[0].caps.length&&opt.toast)opt.toast('Urish majburiy: boshqa dona bilan urishingiz kerak')};
  $$('#ckMode button').forEach(b=>b.onclick=()=>{if(st.mode===b.dataset.m)return;st.mode=b.dataset.m;newGame()});
  $$('#ckLvl button').forEach(b=>b.onclick=()=>{st.lvl=+b.dataset.l;save();draw()});
  function newGame(){const keep={mode:st.mode,lvl:st.lvl};const me=st.mode==='bot'?(st.me===1&&st.log.length?-1:1):1;
    st={b:start(),turn:1,mode:keep.mode,lvl:keep.lvl,me,hist:[],log:[],quiet:0,over:''};flip=st.mode==='bot'&&me===-1;sel=null;prefix=null;save();draw();if(!human())setTimeout(botMove,500)}
  $('#ckNew').onclick=newGame;
  $('#ckUndo').onclick=()=>{if(busy)return;let h=st.hist.pop();if(st.mode==='bot'&&h&&h.turn!==st.me&&st.hist.length)h=st.hist.pop();if(!h)return;Object.assign(st,{b:h.b,turn:h.turn,log:h.log,quiet:h.quiet,last:h.last,over:''});prefix=null;save();draw();if(!human())setTimeout(botMove,400)};
  $('#ckFlip').onclick=()=>{flip=!flip;draw()};
  $('#ckLook').onclick=()=>opt.modal&&lookPicker(opt.modal,draw);
  $('#ckRules').onclick=()=>opt.modal&&opt.modal(`<h3>Shashka qoidalari</h3><ul class="ckrl">
    <li>Donalar faqat qora kataklarda, diagonal bo'yicha oldinga 1 katak yuradi.</li><li><b>Urish majburiy.</b> Oddiy dona oldinga ham, orqaga ham uradi.</li>
    <li>Bir yurishda ketma-ket bir nechta donani urish mumkin, boshlangan urishni oxirigacha davom ettirish shart.</li>
    <li>Oxirgi qatorga yetgan dona <b>damka</b> bo'ladi: diagonal bo'yicha istalgancha yuradi va uzoqdan uradi. Urish paytida damkaga aylansa, damka sifatida davom etadi.</li>
    <li>Raqibning donasi qolmasa yoki yurishga joyi bo'lmasa, siz yutasiz.</li>
    <li>Ko'p yurishli urishda yo'lni katakma-katak bosib ko'rsating.</li></ul><button class="btn gold" data-close>Tushunarli</button>`);
  draw();if(!st.over&&!human())setTimeout(botMove,400);
}
window.SHX_CHECKERS={mount,animMove,boardHtml,boardCls,lookPicker,_t:{start,moves,apply,best,mtxt,isK,side}};
})();
