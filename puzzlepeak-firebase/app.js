/* Puzzle Peak app: state, drag and drop, puzzle widgets, views. Needs data.js (TOPICS, eq). */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tok=(id,html,cls='')=>`<div class="tok ${cls}" data-tok="${id}" tabindex="0" role="button">${html}</div>`;
const faceOf=i=>`<span class="em">${i.face}</span>${i.name?`<span class="nm">${i.name}</span>`:''}`;

/* ---------- players and saved progress (this device) ---------- */
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){return null}};
const fresh=()=>({players:{},active:null});
const slug=n=>String(n).toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,16)||('p'+Math.random().toString(36).slice(2,7));
function cleanPlayer(x){
  if(!x||typeof x!=='object')return null;
  const done={},gems={};
  if(x.done&&typeof x.done==='object')for(const k in x.done){if(/^t\d+p\d+$/.test(k)){const v=Math.round(+x.done[k]);if(v>=1&&v<=3)done[k]=v}}
  if(x.gems&&typeof x.gems==='object')for(const k in x.gems){if(/^\d+$/.test(k)&&x.gems[k])gems[k]=true}
  return {name:String(x.name||'Player').slice(0,16),xp:Math.max(0,Math.min(1e6,Math.round(+x.xp||0))),done,gems,epoch:Math.round(+x.epoch||0),ts:Math.round(+x.ts||0)};
}
function mergePlayer(a,b){
  if(!a)return b;if(!b)return a;
  if(a.epoch!==b.epoch)return a.epoch>b.epoch?a:b;
  const done={...a.done};for(const k in b.done)done[k]=Math.max(done[k]||0,b.done[k]);
  return {name:a.name||b.name,xp:Math.max(a.xp,b.xp),done,gems:{...a.gems,...b.gems},epoch:a.epoch,ts:Math.max(a.ts,b.ts)};
}
const stable=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v);
const same=(a,b)=>stable(a)===stable(b);
function load(){
  try{
    const raw=JSON.parse(LS('pp_v3')||'null');
    if(raw&&raw.players){const s=fresh();for(const id in raw.players){const p=cleanPlayer(raw.players[id]);if(p)s.players[id]=p}s.active=s.players[raw.active]?raw.active:null;return s}
    const old=JSON.parse(LS('pp_v2')||'null');
    if(old&&(old.xp||Object.keys(old.done||{}).length)){const s=fresh();s.players.player1=cleanPlayer({name:'Player 1',xp:old.xp,done:old.done,gems:old.gems,ts:Date.now()});s.active='player1';return s}
  }catch(e){}
  return fresh();
}
let S=load();
const cur=()=>S.players[S.active]||null;
const pk=(t,i)=>`t${t}p${i}`;
const starsOf=(pl,t,i)=>(pl&&pl.done&&pl.done[pk(t,i)])||0;
const doneCountOf=(pl,T)=>T.puzzles.slice(1).filter((_,i)=>starsOf(pl,T.id,i+1)>0).length;
const realCount=T=>T.puzzles.length-1;
const topicDoneOf=(pl,T)=>doneCountOf(pl,T)===realCount(T);
const gemCountOf=pl=>TOPICS.filter(T=>pl&&pl.gems&&pl.gems[T.id]).length;
const stars=(t,i)=>starsOf(cur(),t,i);
const doneCount=T=>doneCountOf(cur(),T);
const topicDone=T=>topicDoneOf(cur(),T);
const gemCount=()=>gemCountOf(cur());
const starRow=n=>`<span class="stars" aria-label="${n} of 3 stars">${[1,2,3].map(i=>`<span class="${i<=n?'':'off'}">⭐</span>`).join('')}</span>`;
const AVATARS=['🦊','🐼','🐯','🐨','🐸','🐙','🦄','🐧','🦉','🐢'];
const avatarFor=id=>AVATARS[[...String(id)].reduce((a,c)=>a+c.charCodeAt(0),0)%AVATARS.length];
const save=()=>{LS('pp_v3',JSON.stringify(S));Cloud.pushProgress()};

/* ---------- drag, drop and tap-to-place ---------- */
function dnd(root,onDrop){
  let sel=null;
  const mark=()=>root.querySelectorAll('[data-tok]').forEach(t=>t.classList.toggle('sel',t.dataset.tok===sel));
  const drop=(id,slot)=>{sel=null;onDrop(id,slot)};
  const tap=t=>{
    const id=t.dataset.tok,own=t.closest('[data-slot]');
    if(sel&&sel!==id&&own){drop(sel,own.dataset.slot);return}
    sel=sel===id?null:id;mark();
  };
  root.addEventListener('click',e=>{
    if(e.target.closest('[data-tok]'))return;
    const s=e.target.closest('[data-slot]');
    if(s&&sel&&root.contains(s))drop(sel,s.dataset.slot);
  });
  root.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    const t=e.target.closest('[data-tok]');
    if(t){e.preventDefault();tap(t);return}
    const s=e.target.closest('[data-slot]');
    if(s&&sel){e.preventDefault();drop(sel,s.dataset.slot)}
  });
  root.addEventListener('pointerdown',e=>{
    if(e.button>0)return;
    const t=e.target.closest('[data-tok]');
    if(!t||!root.contains(t))return;
    const sx=e.clientX,sy=e.clientY;let ghost=null;
    const mv=ev=>{
      if(!ghost&&Math.hypot(ev.clientX-sx,ev.clientY-sy)>8){ghost=t.cloneNode(true);ghost.classList.add('ghost');ghost.classList.remove('sel');document.body.appendChild(ghost);t.classList.add('lift')}
      if(ghost){ghost.style.left=ev.clientX+'px';ghost.style.top=ev.clientY+'px'}
    };
    const up=ev=>{
      removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
      if(ghost){ghost.remove();t.classList.remove('lift');
        const el=document.elementFromPoint(ev.clientX,ev.clientY),s=el&&el.closest('[data-slot]');
        if(s&&root.contains(s))drop(t.dataset.tok,s.dataset.slot);
      }else if(ev.type==='pointerup')tap(t);
    };
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
  });
  return {mark,clear(){sel=null}};
}

/* ---------- widgets: W[type](root,P,ctx) -> {check(),reset()} ---------- */
const W={};

/* ORDER: line characters up using clues */
const orderSat=(c,pos,n)=>{
  const need=[c.a,c.b,c.c].filter(Boolean);
  if(need.some(k=>pos[k]===undefined))return null;
  const p=k=>pos[k];
  switch(c.k){
    case'gt':return p(c.a)<p(c.b);
    case'next':return Math.abs(p(c.a)-p(c.b))===1;
    case'first':return p(c.a)===0;
    case'last':return p(c.a)===n-1;
    case'pos':return p(c.a)===c.p-1;
    case'notfirst':return p(c.a)!==0;
    case'notlast':return p(c.a)!==n-1;
    case'between':return (p(c.a)-p(c.b))*(p(c.a)-p(c.c))<0;
  }
};
W.order=(root,P,ctx)=>{
  const n=P.items.length,by=Object.fromEntries(P.items.map(i=>[i.id,i]));
  let slots,d;
  const nm=id=>by[id].name;
  const txt=c=>{
    const w=P.word,[a0,a1]=P.axis.map(s=>s.toLowerCase());
    switch(c.k){
      case'gt':return `${nm(c.a)} is ${w} than ${nm(c.b)}.`;
      case'next':return `${nm(c.a)} and ${nm(c.b)} stand right next to each other.`;
      case'first':return `${nm(c.a)} is the ${a0}.`;
      case'last':return `${nm(c.a)} is the ${a1}.`;
      case'pos':return `${nm(c.a)} is number ${c.p} in line.`;
      case'notfirst':return `${nm(c.a)} is not the ${a0}.`;
      case'notlast':return `${nm(c.a)} is not the ${a1}.`;
      case'between':return `${nm(c.a)} is somewhere between ${nm(c.b)} and ${nm(c.c)}.`;
    }
  };
  const posMap=()=>{const pos={};slots.forEach((id,i)=>{if(id)pos[id]=i});return pos};
  const draw=()=>{
    const pos=posMap(),tray=P.items.filter(i=>!slots.includes(i.id));
    root.innerHTML=`<div class="axis"><span>${P.axis[0]}</span><i></i><span>${P.axis[1]}</span></div>
    <div class="line">${slots.map((id,i)=>`<div class="slot" data-slot="s${i}" tabindex="0"><small>${i+1}</small>${id?tok(id,faceOf(by[id])):''}</div>`).join('')}</div>
    <div class="tray" data-slot="tray">${tray.map(i=>tok(i.id,faceOf(i))).join('')||'<em>Everyone is in line!</em>'}</div>
    <ul class="clues">${P.clues.map(c=>{const s=ctx.live?orderSat(c,pos,n):null;return `<li class="${s===true?'ok':s===false?'no':''}">${s===true?'✅':s===false?'❌':'🔎'} ${txt(c)}</li>`}).join('')}</ul>`;
    d.mark();
  };
  const reset=()=>{slots=Array(n).fill(null);draw()};
  d=dnd(root,(id,sl)=>{
    const from=slots.indexOf(id);
    if(sl==='tray'){if(from>=0)slots[from]=null}
    else{const to=+sl.slice(1),occ=slots[to];slots[to]=id;if(from>=0)slots[from]=occ}
    draw();
  });
  reset();
  return {reset,getState:()=>({slots}),setState(s){const seen=new Set();slots=Array.from({length:n},(_,i)=>{const x=s&&s.slots&&s.slots[i];if(by[x]&&!seen.has(x)){seen.add(x);return x}return null});draw()},check(){
    if(slots.includes(null))return {ok:false,msg:'Put every character in the line first.'};
    const pos=posMap(),bad=P.clues.find(c=>orderSat(c,pos,n)!==true);
    return bad?{ok:false,msg:`Check this clue again: “${txt(bad)}”`}:{ok:true};
  }};
};

/* SEQ: complete a pattern */
W.seq=(root,P,ctx)=>{
  let fill,rule,d;
  const draw=()=>{
    root.innerHTML=`<div class="seq">${P.seq.map(t=>`<div class="tile">${t}</div>`).join('')}${fill.map((v,i)=>{
      const lv=ctx.live&&v!=null?(v===P.answer[i]?'ok':'no'):'';
      return `<div class="slot tslot ${lv}" data-slot="b${i}" tabindex="0">${v!=null?tok('f'+i,v,'tile'):'?'}</div>`}).join('')}</div>
    <p class="lab">Pattern pieces</p>
    <div class="tray" data-slot="pal">${P.palette.map((t,i)=>tok('p'+i,t,'tile')).join('')}</div>
    ${P.rule?`<div class="rule"><b>${P.rule.q}</b><div class="optrow">${P.rule.opts.map((o,k)=>`<button class="opt ${rule===k?'sel':''}" data-rule="${k}">${o}</button>`).join('')}</div></div>`:''}`;
    d.mark();
    root.querySelectorAll('[data-rule]').forEach(b=>b.onclick=()=>{rule=+b.dataset.rule;draw()});
  };
  const reset=()=>{fill=Array(P.blanks).fill(null);rule=null;draw()};
  d=dnd(root,(id,sl)=>{
    const isF=id[0]==='f',idx=+id.slice(1),val=isF?fill[idx]:P.palette[idx];
    if(sl==='pal'){if(isF)fill[idx]=null}
    else if(sl[0]==='b'){const j=+sl.slice(1),occ=fill[j];fill[j]=val;if(isF)fill[idx]=occ}
    draw();
  });
  reset();
  return {reset,getState:()=>({fill,rule}),setState(s){const f=(s&&s.fill)||[];fill=Array.from({length:P.blanks},(_,i)=>P.palette.includes(f[i])?f[i]:null);rule=Number.isInteger(s&&s.rule)&&P.rule&&s.rule>=0&&s.rule<P.rule.opts.length?s.rule:null;draw()},check(){
    if(fill.includes(null))return {ok:false,msg:'Fill every empty box first.'};
    if(fill.some((v,i)=>v!==P.answer[i]))return {ok:false,msg:'Not quite. Say the pattern out loud from the start. What comes after the last piece?'};
    if(P.rule&&rule!==P.rule.a)return {ok:false,msg:rule===null?'Your pieces fit! Now pick the answer to the question below.':'Your pieces fit, but look again at the question below.'};
    return {ok:true};
  }};
};

/* GRID: logic grid deduction */
W.grid=(root,P,ctx)=>{
  const R=P.rows,C=P.cols;let st;
  const auto=(r,c)=>st[r][c]===0&&(st[r].some(v=>v===2)||R.some((_,i)=>st[i][c]===2));
  const draw=()=>{
    root.innerHTML=`<div class="cluebox"><b>Clues</b><ol>${P.clues.map(t=>`<li>${t}</li>`).join('')}</ol></div>
    <div class="scroll"><table class="gridt"><tr><th></th>${C.map(c=>`<th><span class="em">${c.face}</span><small>${c.name}</small></th>`).join('')}</tr>
    ${R.map((r,i)=>`<tr><th><span class="em">${r.face}</span><small>${r.name}</small></th>${C.map((c,j)=>{
      const v=st[i][j],a=auto(i,j),conf=ctx.live&&v===2&&(st[i].filter(x=>x===2).length>1||R.filter((_,k)=>st[k][j]===2).length>1);
      return `<td><button class="cell v${v} ${a?'auto':''} ${conf?'conf':''}" data-r="${i}" data-c="${j}" aria-label="${r.name}, ${c.name}: ${['empty','not a match','a match'][v]}">${v===2?'✓':(v===1||a)?'✗':''}</button></td>`}).join('')}</tr>`).join('')}</table></div>`;
    root.querySelectorAll('.cell').forEach(b=>b.onclick=()=>{const r=+b.dataset.r,c=+b.dataset.c;st[r][c]=(st[r][c]+1)%3;draw()});
  };
  const reset=()=>{st=R.map(()=>C.map(()=>0));draw()};
  reset();
  return {reset,getState:()=>({st}),setState(s){st=R.map((_,i)=>C.map((_,j)=>{const v=s&&s.st&&s.st[i]&&s.st[i][j];return v===1||v===2?v:0}));draw()},check(){
    const marks=R.map((_,i)=>st[i].indexOf(2));
    if(marks.includes(-1))return {ok:false,msg:'Every row needs one ✓. Use the clues to cross out what cannot be true.'};
    const wrong=marks.findIndex((m,i)=>m!==P.sol[i]);
    return wrong>=0?{ok:false,msg:`Something is off. Re-read the clues about ${R[wrong].name}.`}:{ok:true};
  }};
};

/* TRUTH: truth-tellers and tricksters */
const truthEv=(s,me,A,G)=>{
  switch(s.k){
    case'is':return A[s.w]===s.v;
    case'same':return A[s.w]===A[me];
    case'diff':return A[s.w]!==A[me];
    case'both':return s.ws.every(w=>A[w]===s.v);
    case'count':return G.filter(g=>A[g.id]==='T').length===s.n;
  }
};
const truthRefs=(s,me,G)=>s.k==='is'||s.k==='same'||s.k==='diff'?[s.w,me]:s.k==='both'?[...s.ws,me]:G.map(g=>g.id);
W.truth=(root,P,ctx)=>{
  const G=P.guards,by=Object.fromEntries(G.map(g=>[g.id,g]));let A;
  const name=id=>by[id].name,kind=v=>v==='T'?'a truth-teller':'a trickster';
  const txt=(s)=>{
    switch(s.k){
      case'is':return `${name(s.w)} is ${kind(s.v)}.`;
      case'same':return `${name(s.w)} and I are the same type.`;
      case'diff':return `${name(s.w)} and I are different types.`;
      case'both':return `${name(s.ws[0])} and ${name(s.ws[1])} are both ${s.v==='T'?'truth-tellers':'tricksters'}.`;
      case'count':return `Exactly ${s.n===1?'one':s.n===2?'two':s.n} of us ${s.n===1?'tells':'tell'} the truth.`;
    }
  };
  const fits=id=>{const s=P.st[id];if(!truthRefs(s,id,G).every(r=>A[r]))return null;const v=truthEv(s,id,A,G);return A[id]==='T'?v:!v};
  const draw=()=>{
    root.innerHTML=`<div class="guards">${G.map(g=>{const f=ctx.live?fits(g.id):null;
      return `<div class="guard ${f===true?'ok':f===false?'no':''}"><div class="gface">${g.face}</div><b>${g.name}</b>
      <div class="say">“${txt(P.st[g.id])}”</div>
      <div class="gbtns"><button class="opt ${A[g.id]==='T'?'sel':''}" data-g="${g.id}" data-v="T">😇 Truth-teller</button><button class="opt ${A[g.id]==='L'?'sel':''}" data-g="${g.id}" data-v="L">😈 Trickster</button></div>
      ${ctx.live&&f!==null?`<div class="fit">${f?'✅ Their words fit':'❌ Their words do not fit'}</div>`:''}</div>`}).join('')}</div>`;
    root.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const g=b.dataset.g,v=b.dataset.v;A[g]=A[g]===v?null:v;draw()});
  };
  const reset=()=>{A=Object.fromEntries(G.map(g=>[g.id,null]));draw()};
  reset();
  return {reset,getState:()=>({A}),setState(s){A=Object.fromEntries(G.map(g=>{const v=s&&s.A&&s.A[g.id];return [g.id,v==='T'||v==='L'?v:null]}));draw()},check(){
    if(G.some(g=>!A[g.id]))return {ok:false,msg:'Choose 😇 or 😈 for every guard first.'};
    const bad=G.find(g=>!fits(g.id));
    return bad?{ok:false,msg:`${bad.name}’s sentence does not match your guess. Truth-tellers say only true things, and tricksters say only false things.`}:{ok:true};
  }};
};

/* CROSS: ferry planning */
W.cross=(root,P,ctx)=>{
  let pos,side,aboard,moves,msg,hist;
  const by=Object.fromEntries(P.actors.map(a=>[a.id,a]));
  const fail=(np,dep)=>{
    if(P.mode==='ferry'){const c=P.conf.find(([a,b])=>np[a]===dep&&np[b]===dep);return c?c[2]:null}
    for(const X of['L','R']){const g=P.actors.filter(a=>a.kind==='g'&&np[a.id]===X).length,t=P.actors.filter(a=>a.kind==='t'&&np[a.id]===X).length;if(g>0&&t>g)return P.failMsg}
    return null;
  };
  const bank=X=>P.actors.filter(a=>pos[a.id]===X&&!aboard.includes(a.id));
  const btn=a=>`<button class="pax" data-a="${a.id}"><span class="em">${a.face}</span><span class="nm">${a.name}</span></button>`;
  const draw=()=>{
    root.innerHTML=`<div class="ferry">
      <div class="bank">${bank('L').map(btn).join('')||'<em>empty</em>'}</div>
      <div class="river"><div class="boat ${side}"><div class="crew">${P.mode==='ferry'?'🧑‍✈️':'🛶'}</div><div class="aboard">${aboard.map(id=>btn(by[id])).join('')}</div></div></div>
      <div class="bank">${bank('R').map(btn).join('')||'<em>empty</em>'}</div></div>
      <div class="ferrybar"><button class="btn" id="row">Row across ${side==='L'?'▶':'◀'}</button><button class="btn alt" id="undo" ${hist.length?'':'disabled'}>↩ Undo trip</button>
      <span class="chip">Trips: ${moves}</span><span class="chip">Boat holds ${P.cap}${P.mode==='ferry'?' + the ferryman':''}</span></div>
      <div class="ferrymsg" id="fm">${esc(msg)}</div>`;
    root.querySelectorAll('.pax').forEach(b=>b.onclick=()=>{
      const id=b.dataset.a;
      if(aboard.includes(id)){aboard=aboard.filter(x=>x!==id)}
      else if(pos[id]!==side){msg='That passenger is on the other bank. The boat is on the '+(side==='L'?'left':'right')+'.'}
      else if(aboard.length>=P.cap){msg=`The boat only holds ${P.cap}.`}
      else{aboard.push(id);msg=''}
      draw();
    });
    $('#row',root).onclick=go;
    $('#undo',root).onclick=()=>{const h=hist.pop();pos=h.pos;side=h.side;moves=Math.max(0,moves-1);aboard=[];msg='';draw()};
  };
  const go=()=>{
    if(P.mode==='band'&&!aboard.length){msg='Someone has to row! Put at least one passenger in the boat.';return draw()}
    const np={...pos},dep=side,to=side==='L'?'R':'L';
    aboard.forEach(id=>np[id]=to);
    const f=fail(np,dep);
    if(f){msg='😱 '+f+' Try a different trip.';aboard=[];return draw()}
    hist.push({pos:{...pos},side});pos=np;side=to;aboard=[];moves++;msg='';
    draw();
    if(P.actors.every(a=>pos[a.id]==='R'))ctx.win(`You crossed in ${moves} trips.`);
  };
  const reset=()=>{pos={};P.actors.forEach(a=>pos[a.id]='L');side='L';aboard=[];moves=0;msg='';hist=[];draw()};
  reset();
  return {reset,auto:true,getState:()=>({pos,side,aboard,moves,msg}),setState(s){s=s||{};pos={};P.actors.forEach(a=>pos[a.id]=s.pos&&s.pos[a.id]==='R'?'R':'L');side=s.side==='R'?'R':'L';aboard=(Array.isArray(s.aboard)?s.aboard:[]).filter(id=>by[id]);moves=Number.isInteger(s.moves)?s.moves:0;msg=String(s.msg||'').slice(0,200);hist=[];draw()},check(){return {ok:false,msg:'Get everyone to the right bank, then you are done!'}}};
};

/* BALANCE: scales */
W.balance=(root,P,ctx)=>{
  let place,mcq,d;
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const side=X=>P.tray.filter(t=>place[t.id]===X);
  const draw=()=>{
    const L=sum(P.fixedL)+sum(side('L').map(t=>t.w)),R=sum(P.fixedR)+sum(side('R').map(t=>t.w));
    const th=Math.max(-12,Math.min(12,(R-L)*2));
    const stone=(w,fixed)=>`<div class="stone ${fixed?'fixed':''}">${w}</div>`;
    const tk=t=>P.hidden?tok(t.id,`<span class="em">${t.face}</span>`):tok(t.id,`<span class="w">${t.w}</span>`,'stoneT');
    root.innerHTML=`<div class="scale"><div class="beam" style="transform:rotate(${th}deg)"></div><div class="post"></div>
      <div class="pan" data-slot="L" style="top:${112-th*3}px;left:2%">${P.fixedL.map(w=>stone(w,true)).join('')}${side('L').map(tk).join('')}</div>
      <div class="pan" data-slot="R" style="top:${112+th*3}px;right:2%">${P.fixedR.map(w=>stone(w,true)).join('')}${side('R').map(tk).join('')}</div></div>
      ${P.hidden?'':`<div class="sums"><span>Left: <b>${L}</b></span><span class="${L===R?'bal':''}">${L===R?'⚖️ Balanced!':L>R?'Left is heavier':'Right is heavier'}</span><span>Right: <b>${R}</b></span></div>`}
      <p class="lab">${P.hidden?'Fruits':'Weights'} (drag onto a pan)</p>
      <div class="tray" data-slot="tray">${side('tray').map(tk).join('')||'<em>All placed</em>'}</div>
      ${P.mcq?`<div class="rule"><b>${P.mcq.q}</b><div class="optrow">${P.mcq.opts.map((o,k)=>`<button class="opt ${mcq===k?'sel':''}" data-mc="${k}">${o}</button>`).join('')}</div></div>`:''}`;
    d.mark();
    root.querySelectorAll('[data-mc]').forEach(b=>b.onclick=()=>{mcq=+b.dataset.mc;draw()});
  };
  const reset=()=>{place={};P.tray.forEach(t=>place[t.id]='tray');mcq=null;draw()};
  d=dnd(root,(id,sl)=>{place[id]=sl;draw()});
  reset();
  return {reset,getState:()=>({place,mcq}),setState(s){place={};P.tray.forEach(t=>{const v=s&&s.place&&s.place[t.id];place[t.id]=v==='L'||v==='R'?v:'tray'});mcq=Number.isInteger(s&&s.mcq)?s.mcq:null;draw()},check(){
    if(P.mcq)return mcq===P.mcq.a?{ok:true}:{ok:false,msg:mcq===null?'Pick an answer first.':'Try the scale again: compare the fruits two at a time.'};
    const L=sum(P.fixedL)+sum(side('L').map(t=>t.w)),R=sum(P.fixedR)+sum(side('R').map(t=>t.w)),used=side('L').length+side('R').length;
    if(!used)return {ok:false,msg:'Drag some weights onto the pans.'};
    if(P.need&&used!==P.need)return {ok:false,msg:`Use exactly ${P.need} weights.`};
    if(L!==R)return {ok:false,msg:`Not level yet. The ${L>R?'left':'right'} side is heavier by ${Math.abs(L-R)}.`};
    return {ok:true};
  }};
};

/* VENN: sort into overlapping circles */
W.venn=(root,P,ctx)=>{
  let place,d;const zones=['A','AB','B','N'];
  const tk=t=>{const z=place[t.id];const mk=ctx.live&&z!=='tray'?(z===t.z?'okk':'nok'):'';return tok(t.id,faceOf(t),'vt '+mk)};
  const inZ=z=>P.items.filter(t=>place[t.id]===z).map(tk).join('');
  const draw=()=>{
    root.innerHTML=`<div class="venn"><div class="vc va"></div><div class="vc vb"></div>
      <div class="vlab la">${P.A}</div><div class="vlab lb">${P.B}</div>
      <div class="vz za" data-slot="A">${inZ('A')}</div><div class="vz zab" data-slot="AB">${inZ('AB')}</div><div class="vz zb" data-slot="B">${inZ('B')}</div></div>
      <div class="vz zn" data-slot="N"><small>Neither</small>${inZ('N')}</div>
      <p class="lab">Crates to sort</p><div class="tray" data-slot="tray">${inZ('tray')||'<em>All sorted!</em>'}</div>`;
    d.mark();
  };
  const reset=()=>{place={};P.items.forEach(t=>place[t.id]='tray');draw()};
  d=dnd(root,(id,sl)=>{place[id]=sl;draw()});
  reset();
  return {reset,getState:()=>({place}),setState(s){place={};P.items.forEach(t=>{const v=s&&s.place&&s.place[t.id];place[t.id]=zones.includes(v)?v:'tray'});draw()},check(){
    if(P.items.some(t=>place[t.id]==='tray'))return {ok:false,msg:'Sort every crate first.'};
    const bad=P.items.filter(t=>place[t.id]!==t.z).length;
    return bad?{ok:false,msg:`${bad} crate${bad>1?'s are':' is'} in the wrong spot. For each one, ask: does it fit ${P.A.toLowerCase()}? does it fit ${P.B.toLowerCase()}?`}:{ok:true};
  }};
};

/* COMBO: build every outfit */
W.combo=(root,P,ctx)=>{
  let sel,found,note;const total=P.cats.reduce((a,c)=>a*c.opts.length,1);
  const draw=()=>{
    const cur=P.cats.map((c,i)=>c.opts[sel[i]].face).join('');
    root.innerHTML=`<div class="combo">${P.cats.map((c,i)=>`<div class="crow"><b>${c.name}</b>${c.opts.map((o,k)=>`<button class="opt ${sel[i]===k?'sel':''}" data-c="${i}" data-k="${k}"><span class="em">${o.face}</span> ${o.name}</button>`).join('')}</div>`).join('')}
      <div class="preview"><div class="em big">${cur}</div><button class="btn" id="addc">Add to wardrobe</button></div>
      <div class="cnote">${esc(note)}</div></div>
      <p class="lab">Your wardrobe: ${found.length} ${P.noun}</p>
      <div class="tray">${found.map(f=>`<span class="tile">${f.split('|').join('')}</span>`).join('')||'<em>Nothing yet</em>'}</div>`;
    root.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{sel[+b.dataset.c]=+b.dataset.k;note='';draw()});
    $('#addc',root).onclick=()=>{const k=P.cats.map((c,i)=>c.opts[sel[i]].face).join('|');if(found.includes(k))note='⚠️ You already have that one! Try something different.';else{found.push(k);note='✅ Added!'}draw()};
  };
  const reset=()=>{sel=P.cats.map(()=>0);found=[];note='';draw()};
  reset();
  return {reset,getState:()=>({sel,found,note}),setState(s){s=s||{};sel=P.cats.map((c,i)=>{const v=s.sel&&s.sel[i];return Number.isInteger(v)&&v>=0&&v<c.opts.length?v:0});
      const ok=k=>typeof k==='string'&&k.split('|').length===P.cats.length&&k.split('|').every((f,i)=>P.cats[i].opts.some(o=>o.face===f));
      found=[...new Set((Array.isArray(s.found)?s.found:[]).filter(ok))];note=String(s.note||'').slice(0,100);draw()},check(){
    if(found.length===total)return {ok:true,msg:`${P.cats.map(c=>c.opts.length).join(' × ')} = ${total}`};
    return {ok:false,msg:found.length?`You have ${found.length} so far, and there are more! Change just one thing at a time.`:'Add a costume first.'};
  }};
};

/* HANDS: handshake graph */
W.hands=(root,P,ctx)=>{
  let edges,pick;const n=P.n,total=n*(n-1)/2,R=105,cx=140,cy=140;
  const xy=i=>[cx+R*Math.sin(2*Math.PI*i/n),cy-R*Math.cos(2*Math.PI*i/n)];
  const cols=['#ff7a59','#ffc21a','#2fb870','#2e8bf0','#a56cf0','#ff5d8f','#14b8c4'];
  const draw=()=>{
    const lines=[...edges].map(k=>{const[a,b]=k.split('-').map(Number),[x1,y1]=xy(a),[x2,y2]=xy(b);return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1b2340" stroke-width="3" stroke-linecap="round"/>`}).join('');
    const nodes=[...Array(n)].map((_,i)=>{const[x,y]=xy(i);return `<g class="hn ${pick===i?'sel':''}" data-n="${i}" tabindex="0" role="button" aria-label="Clown ${String.fromCharCode(65+i)}"><circle cx="${x}" cy="${y}" r="24" fill="${cols[i%cols.length]}" stroke="#1b2340" stroke-width="3"/><text x="${x}" y="${y+7}" text-anchor="middle" font-family="Baloo 2,sans-serif" font-weight="800" font-size="20" fill="#1b2340">${String.fromCharCode(65+i)}</text></g>`}).join('');
    root.innerHTML=`<div class="handwrap"><svg viewBox="0 0 280 280" width="300" height="300" role="img" aria-label="Clowns in a circle">${lines}${nodes}</svg>
      <div class="handinfo"><div class="chip">Handshakes drawn: ${edges.size}</div>
      ${P.mode==='num'?`<label for="hn" class="lab">How many handshakes in all?</label><input id="hn" inputmode="numeric" autocomplete="off" value="${esc(P._v||'')}">`:`<div class="cnote">Tap two clowns to draw a handshake. Tap the same pair again to erase it.</div>`}</div></div>`;
    const go=e=>{const g=e.target.closest('[data-n]');if(!g)return;const i=+g.dataset.n;
      if(pick===null)pick=i;else if(pick===i)pick=null;else{const k=[Math.min(pick,i),Math.max(pick,i)].join('-');edges.has(k)?edges.delete(k):edges.add(k);pick=null}draw()};
    root.querySelectorAll('[data-n]').forEach(g=>{g.onclick=go;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go(e)}}});
    const inp=$('#hn',root);if(inp)inp.oninput=()=>{P._v=inp.value};
  };
  const reset=()=>{edges=new Set();pick=null;P._v='';draw()};
  reset();
  return {reset,getState:()=>({edges:[...edges],pick,v:P._v}),setState(s){s=s||{};edges=new Set((Array.isArray(s.edges)?s.edges:[]).filter(k=>/^\d-\d$/.test(k)&&k.split('-').every(x=>+x<n)&&+k[0]<+k[2]));pick=Number.isInteger(s.pick)&&s.pick>=0&&s.pick<n?s.pick:null;P._v=String(s.v||'').replace(/[^0-9]/g,'').slice(0,6);draw()},check(){
    if(P.mode==='num'){const v=parseInt(P._v,10);if(isNaN(v))return {ok:false,msg:'Type a number first.'};
      return v===P.ans?{ok:true}:{ok:false,msg:'Not yet. Draw the lines to count them, or find a pattern: the first clown has 5 handshakes, the next has 4 new ones…'}}
    return edges.size===total?{ok:true}:{ok:false,msg:edges.size>total?'Too many lines!':`You have ${edges.size}. Every pair of clowns needs one handshake line, so keep going!`};
  }};
};

/* TWIST: rotate and flip */
const tw={
  rot:c=>c.map(([r,k])=>[k,-r]),flip:c=>c.map(([r,k])=>[r,-k]),
  apply(c,rot,flip){let x=flip?tw.flip(c):c;for(let i=0;i<rot%4;i++)x=tw.rot(x);return x},
  norm(c){const mr=Math.min(...c.map(p=>p[0])),mc=Math.min(...c.map(p=>p[1]));return c.map(([r,k])=>[r-mr,k-mc]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])},
  key(c){return JSON.stringify(tw.norm(c))},
  svg(c,fill){const n=tw.norm(c),s=30,w=5*s;const mr=Math.max(...n.map(p=>p[0]))+1,mc=Math.max(...n.map(p=>p[1]))+1,ox=(w-mc*s)/2,oy=(w-mr*s)/2;
    return `<svg viewBox="0 0 ${w} ${w}" width="170" height="170" role="img" aria-label="shape"><rect width="${w}" height="${w}" rx="12" fill="#fff" stroke="#1b2340" stroke-width="3"/>${n.map(([r,k])=>`<rect x="${ox+k*s}" y="${oy+r*s}" width="${s}" height="${s}" fill="${fill}" stroke="#1b2340" stroke-width="2.5"/>`).join('')}</svg>`}
};
W.twist=(root,P,ctx)=>{
  let rot,flip;const tk=tw.key(tw.apply(P.cells,P.target.rot,P.target.flip));
  const match=()=>tw.key(tw.apply(P.cells,rot,flip))===tk;
  const draw=()=>{
    root.innerHTML=`<div class="twist"><div><div class="lab">Your piece</div>${tw.svg(tw.apply(P.cells,rot,flip),'#ffc21a')}</div><div class="arrow">➜</div><div><div class="lab">Keyhole</div>${tw.svg(tw.apply(P.cells,P.target.rot,P.target.flip),'#b9c0d9')}</div></div>
    <div class="actions" style="justify-content:center;margin-top:12px"><button class="btn alt" id="rt">↻ Turn</button><button class="btn alt" id="fl">⇋ Flip</button></div>
    ${ctx.live?`<div class="cnote" style="text-align:center">${match()?'✅ It matches! Press Check.':'Keep turning and flipping…'}</div>`:''}`;
    $('#rt',root).onclick=()=>{rot=(rot+1)%4;draw()};$('#fl',root).onclick=()=>{flip=!flip;draw()};
  };
  const reset=()=>{rot=0;flip=false;draw()};
  reset();
  return {reset,getState:()=>({rot,flip}),setState(s){rot=Number.isInteger(s&&s.rot)?((s.rot%4)+4)%4:0;flip=!!(s&&s.flip);draw()},check(){return match()?{ok:true}:{ok:false,msg:'The shapes do not match yet. Try turning, then flipping, or flipping, then turning.'}}};
};

/* SUDOKU: 4x4 animal grid */
W.sudoku=(root,P,ctx)=>{
  let g,d;
  const dup=()=>{const bad=new Set();const grp=[];for(let k=0;k<4;k++){grp.push([0,1,2,3].map(c=>k*4+c));grp.push([0,1,2,3].map(r=>r*4+k))}
    for(let br=0;br<4;br+=2)for(let bc=0;bc<4;bc+=2)grp.push([br*4+bc,br*4+bc+1,(br+1)*4+bc,(br+1)*4+bc+1]);
    grp.forEach(cells=>{const seen={};cells.forEach(i=>{const v=g[i];if(!v)return;(seen[v]=seen[v]||[]).push(i)});Object.values(seen).forEach(a=>{if(a.length>1)a.forEach(i=>bad.add(i))})});return bad};
  const draw=()=>{
    const bad=dup();
    root.innerHTML=`<div class="sgrid">${g.map((v,i)=>{
      const fixed=P.giv[i]>0,cls=`scell ${fixed?'fixed':''} ${(i&3)===1?'rb':''} ${(i>>2)===1?'bb':''} ${ctx.live&&bad.has(i)?'bad':''}`;
      return fixed?`<div class="${cls}"><span class="em">${P.syms[v-1]}</span></div>`:`<div class="${cls}" data-slot="x${i}" tabindex="0">${v?tok('c'+i,`<span class="em">${P.syms[v-1]}</span>`,'stk'):''}</div>`}).join('')}</div>
    <p class="lab">Animals (drag one into a square)</p>
    <div class="tray" data-slot="pal">${[1,2,3,4].map(k=>tok('p'+k,`<span class="em">${P.syms[k-1]}</span>`,'stk')).join('')}${tok('p0','<span class="em">🧽</span>','stk')}</div>`;
    d.mark();
  };
  const reset=()=>{g=[...P.giv];draw()};
  d=dnd(root,(id,sl)=>{
    const isC=id[0]==='c',from=+id.slice(1),val=isC?g[from]:+id.slice(1);
    if(sl==='pal'){if(isC)g[from]=0}
    else if(sl[0]==='x'){const j=+sl.slice(1);if(P.giv[j])return draw();if(isC)g[from]=0;g[j]=val}
    draw();
  });
  reset();
  return {reset,getState:()=>({g}),setState(s){const a=(s&&s.g)||[];g=P.giv.map((v,i)=>v?v:(Number.isInteger(a[i])&&a[i]>=0&&a[i]<=4?a[i]:0));draw()},check(){
    if(g.includes(0))return {ok:false,msg:'Fill every square first.'};
    return dup().size?{ok:false,msg:'Some animals repeat in a row, column or box. Look closely.'}:{ok:true};
  }};
};

/* MC: simple choice */
W.mc=(root,P,ctx)=>{
  let sel;
  const draw=()=>{root.innerHTML=`${P.vis?`<div class="vis">${P.vis}</div>`:''}<div class="qtext">${P.q}</div><div class="optrow big">${P.opts.map((o,k)=>`<button class="opt ${sel===k?'sel':''}" data-k="${k}">${o}</button>`).join('')}</div>`;
    root.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{sel=+b.dataset.k;draw()})};
  const reset=()=>{sel=null;draw()};reset();
  return {reset,getState:()=>({sel}),setState(s){sel=Number.isInteger(s&&s.sel)&&s.sel>=0&&s.sel<P.opts.length?s.sel:null;draw()},check(){return sel===P.a?{ok:true}:{ok:false,msg:sel===null?'Pick an answer first.':'Not quite. Take a look at the hint if you like!'}}};
};

/* ---------- cloud: rooms, progress sync, shared live session ---------- */
const Cleanup=[];
const Cloud={B:null,room:null,uid:null,status:'solo',note:'',unsubs:[],rosterUn:null,roster:{},rosterLoaded:false,wantS:null,tutorAs:null,booting:null,pushT:null,busy:false};
Cloud.setStatus=(s,note)=>{
  Cloud.status=s;Cloud.note=note||'';
  const el=$('#syncStat');if(!el)return;
  const m={solo:['💾 This device',"Progress is saved on this device only. Ask your tutor for a room link to sync."],
    connecting:['⏳ Connecting…','Connecting to the room…'],
    room:[`🌲 Room ${Cloud.room}`,'Synced with your tutor’s room.'],
    error:['⚠️ Not syncing',note||'Could not reach the room. Progress is still saved on this device.']}[s];
  el.textContent=m[0];el.title=m[1];el.classList.toggle('on',s==='room');
};
async function loadBackend(){
  const q=new URLSearchParams(location.search);
  if(!window.FIREBASE_CONFIG||q.get('demo')==='1'){return window.LQ_DemoBackend||null}
  try{const m=await import('./backend-firebase.js');return await m.create(window.FIREBASE_CONFIG)}catch(e){console.error('Firebase failed to start',e);return null}
}
Cloud.ensureBackend=()=>Cloud.booting||(Cloud.booting=loadBackend().then(b=>{Cloud.B=b;return b}));
Cloud.start=async()=>{
  const q=new URLSearchParams(location.search);
  const r=(q.get('room')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12);
  if(r)LS('lq_room',r);
  const sp=(q.get('s')||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,24);
  if(sp)Cloud.wantS=sp;
  Cloud.room=LS('lq_room')||null;
  if(!Cloud.room){Cloud.setStatus('solo');return}
  await Cloud.join();
};
Cloud.join=async()=>{
  try{
    Cloud.setStatus('connecting');
    const B=await Cloud.ensureBackend();
    if(!B){Cloud.setStatus('error','Online sync is not set up for this site.');return}
    if(!B.user())await B.ensureAnon();
    Cloud.uid=B.user().uid;
    const room=await B.get('lq_rooms/'+Cloud.room);
    if(!room){Cloud.setStatus('error','That room code was not found. Check the link your tutor sent.');return}
    const as=LS('lq_as');
    Cloud.tutorAs=(as&&!B.user().anon&&room.tutorUid===Cloud.uid&&S.players[as])?as:null;
    if(Cloud.tutorAs)S.active=Cloud.tutorAs;else LS('lq_as',null);
    Cloud.setStatus('room');Cloud.watchRoster();Cloud.bind();
  }catch(e){console.warn(e);Cloud.setStatus('error')}
};
Cloud.leave=()=>{Cloud.unbind();Live.reset();if(Cloud.rosterUn){Cloud.rosterUn();Cloud.rosterUn=null}Cloud.roster={};Cloud.rosterLoaded=false;Cloud.tutorAs=null;LS('lq_as',null);LS('lq_room',null);Cloud.room=null;Cloud.setStatus('solo')};
Cloud.unbind=()=>{Cloud.unsubs.forEach(f=>{try{f()}catch(e){}});Cloud.unsubs=[]};
Cloud.base=()=>`lq_rooms/${Cloud.room}`;
/* the list of students in this room (created by the tutor) */
Cloud.watchRoster=()=>{
  if(Cloud.rosterUn){Cloud.rosterUn();Cloud.rosterUn=null}
  Cloud.rosterLoaded=false;
  Cloud.rosterUn=Cloud.B.onCol(`${Cloud.base()}/players`,m=>{
    const r={};for(const id in (m||{})){const p=cleanPlayer(m[id]);if(p&&/^[a-z0-9]{1,24}$/.test(id))r[id]=p}
    const changed=!Cloud.rosterLoaded||Object.keys(r).sort().join()!==Object.keys(Cloud.roster).sort().join();
    Cloud.roster=r;Cloud.rosterLoaded=true;
    if(Cloud.wantS&&r[Cloud.wantS]&&!Cloud.tutorAs){const w=Cloud.wantS;Cloud.wantS=null;pickPlayer(w);return}
    if(changed){const h=location.hash;if(h==='#who'||(!cur()&&h!=='#tutor'&&h!=='#grownups'))render(true)}
  },()=>{});
};
Cloud.bind=()=>{
  Cloud.unbind();Live.reset();
  if(Cloud.status!=='room'||!S.active||!Cloud.B)return;
  const B=Cloud.B,pid=S.active;
  Cloud.unsubs.push(B.onDoc(`${Cloud.base()}/players/${pid}`,d=>{
    const r=cleanPlayer(d);if(!r||!cur())return;
    const m=mergePlayer(cur(),r);
    if(!same(m,cur())){S.players[S.active]=m;LS('pp_v3',JSON.stringify(S));header();const h=location.hash;if(!h||h==='#home'||/^#topic-/.test(h))render(true)}
    if(!same(m,r))Cloud.pushProgress();
  },()=>{}));
  if(!Cloud.tutorAs)Cloud.unsubs.push(B.onDoc(`${Cloud.base()}/notes/${pid}`,d=>{
    if(!d||typeof d.msg!=='string')return;
    const ts=Math.round(+d.ts||0),seen=+(LS('lq_note_ts')||0);
    if(ts>seen&&Date.now()-ts<6*3600e3){LS('lq_note_ts',String(ts));showNote(d.msg.slice(0,300))}
  },()=>{}));
  Cloud.unsubs.push(B.onDoc(`${Cloud.base()}/live/${pid}`,Live.onRemote,()=>{}));
  Cloud.pushProgress();
};
Cloud.pushProgress=()=>{
  if(Cloud.status!=='room'||!cur())return;
  clearTimeout(Cloud.pushT);
  Cloud.pushT=setTimeout(async()=>{
    if(Cloud.busy){Cloud.pushProgress();return}
    Cloud.busy=true;
    try{await Cloud.B.set(`${Cloud.base()}/players/${S.active}`,{...cur(),v:1})}catch(e){console.warn(e);Cloud.setStatus('error')}
    Cloud.busy=false;
  },400);
};
function showNote(msg){
  const d=document.createElement('div');d.className='toast sticker';
  d.innerHTML=`<div class="avatar">🎧</div><div><b>Message from your tutor</b><p></p></div><button class="btn small" aria-label="Close">OK</button>`;
  d.querySelector('p').textContent=msg;
  d.querySelector('button').onclick=()=>d.remove();
  document.body.appendChild(d);
}
function pickPlayer(id){
  const rp=Cloud.status==='room'?Cloud.roster[id]:null;
  const m=mergePlayer(S.players[id]||null,rp||null)||cleanPlayer({name:id,ts:Date.now()});
  S.players[id]=m;S.active=id;
  if(Cloud.tutorAs){Cloud.tutorAs=id;LS('lq_as',id)}
  LS('pp_v3',JSON.stringify(S));
  Cloud.bind();location.hash='#home';render();
}

/* shared live session: the student and the tutor control the same screen.
   Every change writes one small doc; the other device applies it. */
const ROUTE_OK=/^#(home|topic-\d+|play-\d+-\d+)$/;
const keyOf=s=>[s.route,s.stj||'',s.wrongs|0,s.hinted?1:0,s.solved?1:0,s.fbk||''].join('|');
const Live={me:(()=>{try{let m=sessionStorage.getItem('lq_me');if(!m){m=Math.random().toString(36).slice(2,9);sessionStorage.setItem('lq_me',m)}return m}catch(e){return Math.random().toString(36).slice(2,9)}})(),sess:{route:'#home',stj:'',wrongs:0,hinted:false,solved:false,fbk:null,title:'',w:'',log:[]},
  lastKey:'',lastSig:'',timer:null,busy:false,again:false,ready:false,pending:null,view:null};
Live.reset=()=>{Live.ready=false;Live.pending=null;Live.lastKey='';Live.lastSig='';clearTimeout(Live.timer)};
Live.push=(p,logMsg)=>{
  Object.assign(Live.sess,p);
  if(logMsg)Live.sess.log=[...(Live.sess.log||[]).slice(-11),{ts:Date.now(),m:String(logMsg).slice(0,120)}];
  Live.sched(!!logMsg);
};
Live.sched=force=>{
  if(Cloud.status!=='room'||!Live.ready)return;
  if(!force&&keyOf(Live.sess)===Live.lastKey)return;
  clearTimeout(Live.timer);Live.timer=setTimeout(Live.flush,300);
};
Live.flush=async()=>{
  if(Cloud.status!=='room'||!cur()||!Live.ready)return;
  if(Live.busy){Live.again=true;return}
  Live.busy=true;
  const s=Live.sess,pm=s.route.match(/^#play-(\d+)-(\d+)$/),tm=s.route.match(/^#topic-(\d+)$/);
  const doc={route:s.route,stj:s.stj||'',wrongs:s.wrongs|0,hinted:!!s.hinted,solved:!!s.solved,fbk:s.fbk||null,log:s.log||[],
    page:pm?'play':tm?'topic':'home',t:pm?+pm[1]:tm?+tm[1]:0,p:pm?+pm[2]:-1,title:s.title||'',w:s.w||'',name:cur().name,by:Live.me,ts:Date.now()};
  Live.lastKey=keyOf(s);
  try{await Cloud.B.set(`${Cloud.base()}/live/${S.active}`,doc)}catch(e){}
  Live.busy=false;
  if(Live.again){Live.again=false;Live.sched()}
};
Live.onRemote=d=>{
  if(!Live.ready){
    Live.ready=true;
    if(d&&(d.by!==Live.me||d.route===(location.hash||'#home'))&&Date.now()-(+d.ts||0)<20*60e3&&ROUTE_OK.test(String(d.route))){Live.lastSig=d.by+':'+d.ts;Live.adopt(d)}
    else Live.sched(true);
    return;
  }
  if(!d||d.by===Live.me)return;
  const sig=d.by+':'+d.ts;if(sig===Live.lastSig)return;
  Live.lastSig=sig;Live.adopt(d);
};
Live.adopt=d=>{
  if(!ROUTE_OK.test(String(d.route)))return;
  const s=Live.sess;
  s.route=d.route;s.title=String(d.title||'').slice(0,80);s.w=String(d.w||'').slice(0,20);
  s.log=Array.isArray(d.log)?d.log.slice(-12).map(e=>({ts:+(e&&e.ts)||0,m:String((e&&e.m)||'').slice(0,120)})):[];
  s.wrongs=Math.max(0,Math.min(99,Math.round(+d.wrongs||0)));s.hinted=!!d.hinted;s.solved=!!d.solved;
  s.fbk=d.fbk==='bad'||d.fbk==='hint'?d.fbk:null;s.stj=typeof d.stj==='string'?d.stj.slice(0,20000):'';
  Live.lastKey=keyOf(s);
  const here=location.hash||'#home';
  if(!ROUTE_OK.test(here))return;
  if(here!==d.route){Live.pending=d;location.hash=d.route}
  else if(Live.view)Live.view.apply(d);
};
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')Live.flush()});

/* ---------- views ---------- */
const app=$('#app');
function header(){
  const pl=cur();
  $('#gemStat').textContent='💎 '+gemCount()+'/10';
  $('#xpStat').textContent='⚡ '+(pl?pl.xp:0);
  const w=$('#whoPill');w.textContent=pl?`${avatarFor(S.active)} ${pl.name}`:'👤 Who’s playing?';
  const h=location.hash||'#home';
  $('#nGrown').classList.toggle('on',h==='#grownups'||h==='#tutor');
  Cloud.setStatus(Cloud.status,Cloud.note);
  const tb=$('#tbar');
  if(tb){
    if(Cloud.tutorAs&&pl){
      tb.hidden=false;tb.textContent='';
      const sp=document.createElement('span');sp.textContent=`🎧 Tutor mode: you and ${pl.name} are on the same screen`;
      const bt=document.createElement('button');bt.className='btn small alt';bt.textContent='← Back to dashboard';bt.onclick=exitAs;
      tb.append(sp,bt);
    }else tb.hidden=true;
  }
}
function exitAs(){
  Cloud.unbind();Live.reset();Cloud.tutorAs=null;LS('lq_as',null);S.active=null;LS('pp_v3',JSON.stringify(S));
  if(location.hash==='#tutor')render();else location.hash='#tutor';
}
function enterAs(pid){
  const rp=Tutor.players[pid];if(!rp||!Cloud.B)return;
  Cloud.unbind();Live.reset();
  Cloud.room=Tutor.room;LS('lq_room',Tutor.room);Cloud.uid=Cloud.B.user().uid;
  Cloud.tutorAs=pid;LS('lq_as',pid);
  S.players[pid]=mergePlayer(S.players[pid]||null,rp);S.active=pid;LS('pp_v3',JSON.stringify(S));
  Cloud.setStatus('room');Cloud.watchRoster();Cloud.bind();
  location.hash='#home';render();
}
function boom(n=26){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const em=['🎉','⭐','✨','🎈','🧩','🌟'];
  for(let i=0;i<n;i++){const s=document.createElement('span');s.className='fall';s.textContent=em[i%em.length];
    s.style.left=Math.random()*96+'vw';s.style.animationDelay=(Math.random()*.7)+'s';document.body.appendChild(s);setTimeout(()=>s.remove(),3400)}
}
const tcss=T=>`--tc:${T.c};--tl:${T.l}`;

function whoView(){
  const room=Cloud.status==='room';
  if(Cloud.room&&Cloud.status==='connecting'){app.innerHTML='<div class="sticker panel who"><h1>Connecting…</h1><p class="how">Joining your tutor’s room.</p></div>';return}
  const src=room?Cloud.roster:S.players,ids=Object.keys(src);
  const grid=ids.map(id=>`<button class="btn alt whobtn" data-p="${esc(id)}"><span class="em">${avatarFor(id)}</span><span>${esc(src[id].name)}</span><small>${gemCountOf(src[id])}/10 gems</small></button>`).join('');
  app.innerHTML=`<div class="sticker panel who"><h1>Who’s playing?</h1>
  ${room?`<p class="how">Tap your name to start. Your tutor makes the names, so ask them if yours is missing.</p>
    <div class="whogrid">${grid||(Cloud.rosterLoaded?'<p class="tip">Your name isn’t here yet. Ask your tutor to add you.</p>':'<p class="tip">Loading names…</p>')}</div>
    <p class="tip">🌲 Room ${esc(Cloud.room)}</p>`
  :`<p class="how">Pick your name, or type a new one. Each player keeps their own gems and stars.</p>
    <div class="whogrid">${grid}</div>
    <div class="newp"><label for="pname" class="lab">New player name</label><div class="actions" style="margin-top:6px"><input id="pname" maxlength="16" autocomplete="off" placeholder="Your name"><button class="btn" id="addp">Start playing ▶</button></div></div>`}</div>`;
  app.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>pickPlayer(b.dataset.p));
  const ap=$('#addp');
  if(ap){
    const add=()=>{
      const name=$('#pname').value.trim().slice(0,16);if(!name)return $('#pname').focus();
      const id=slug(name);if(!S.players[id])S.players[id]=cleanPlayer({name,ts:Date.now()});
      pickPlayer(id);
    };
    ap.onclick=add;$('#pname').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}};
  }
}

function home(){
  const g=gemCount(),all=g===10,pl=cur();
  const cards=TOPICS.map(T=>{
    const dn=doneCount(T),tot=realCount(T);
    return `<a class="sticker region" href="#topic-${T.id}" style="${tcss(T)}">
      <div class="rtop"><span class="ricon">${T.icon}</span><span class="rgem ${pl.gems[T.id]?'got':''}" title="${pl.gems[T.id]?'Gem collected':'Gem not collected yet'}">${pl.gems[T.id]?T.gem:'◇'}</span></div>
      <h2>${T.name}</h2><div class="rskill">${T.skill}</div>
      <div class="rbar"><i style="width:${dn/tot*100}%"></i></div><div class="rfoot">${dn} of ${tot} episodes</div></a>`}).join('');
  app.innerHTML=`<section class="hero">
    <div><h1>Crack the case. <mark>Think like a detective.</mark></h1>
    <p class="lead">Ten regions, ten logic skills. Drag, flip, sort and deduce your way across Puzzle Peak to rebuild the Golden Compass.</p></div>
    <div class="sticker bixbox"><span class="big" aria-hidden="true">🦊</span>
      <div class="bubble">${all?'You did it! The Golden Compass points the way home. 🧭':`Hi ${esc(pl.name)}, I’m Bix! The Golden Compass cracked into 10 gems. Each region has one. Start anywhere you like!`}</div></div>
  </section>
  <div class="sticker gembar"><b>Compass gems</b><div class="gems">${TOPICS.map(T=>`<span class="gslot ${pl.gems[T.id]?'got':''}" title="${T.name}">${pl.gems[T.id]?T.gem:'◇'}</span>`).join('')}</div><span class="chip">${g} of 10</span></div>
  ${all?'<div class="sticker trophy"><div style="font-size:3rem">🧭🏆</div><h2>The Golden Compass is whole again!</h2><p>You solved every region. You are a Puzzle Peak Master Detective.</p></div>':''}
  <h2 class="sec">Choose a region</h2>
  <div class="regions">${cards}</div>`;
}

function topicView(id){
  const T=TOPICS[id-1];if(!T){location.hash='#home';return}
  const pl=cur();
  const eps=T.puzzles.map((P,i)=>{
    const n=stars(T.id,i);
    return `<a class="sticker ep" href="#play-${T.id}-${i}"><div class="epn">${i===0?'🎓':i}</div><div class="eptxt"><b>${i===0?'Training ground':'Episode '+i}: ${P.title}</b><span>${i===0?'Learn this skill by playing. Clues light up as you go.':P.story.text.slice(0,70)+(P.story.text.length>70?'…':'')}</span></div>${n?starRow(n):'<span class="go">Play ▶</span>'}</a>`}).join('');
  app.innerHTML=`<div class="crumb"><a href="#home">Home</a> › ${T.name}</div>
  <div class="sticker tbanner" style="${tcss(T)}"><div class="ricon big">${T.icon}</div><div><h1>${T.name}</h1><div class="rskill">Skill: ${T.skill}</div><p>${T.skillLong}</p></div></div>
  <div class="story"><div class="avatar">${T.guardian.face}</div><div class="bubble2"><b>${T.guardian.name}</b><p>${T.intro}</p></div></div>
  <div class="eplist" style="${tcss(T)}">${eps}</div>
  ${pl.gems[T.id]?`<div class="sticker trophy" style="margin-top:22px"><div style="font-size:3rem">${T.gem}</div><h2>Gem collected!</h2><p>${T.finale}</p></div>`:`<p class="tip">Solve every episode to earn the ${T.name} gem. You can play them in any order.</p>`}`;
}

function playView(ti,pi){
  const T=TOPICS[ti-1],P=T&&T.puzzles[pi];if(!P){location.hash='#home';return}
  const live=pi===0,last=pi===T.puzzles.length-1,route=`#play-${ti}-${pi}`;
  app.innerHTML=`<div class="crumb"><a href="#home">Home</a> › <a href="#topic-${T.id}">${T.name}</a> › ${live?'Training ground':'Episode '+pi}</div>
  <div class="story"><div class="avatar">${T.guardian.face}</div><div class="bubble2"><b>${T.guardian.name}</b><p>${P.story.text}</p></div></div>
  <div class="sticker panel play" style="${tcss(T)}"><div class="ptitle"><h2>${live?'🎓 ':''}${P.title}</h2></div>${P.how?`<p class="how">💡 ${P.how}</p>`:''}
    <div id="wid"></div>
    <div class="actions" id="acts"><button class="btn" id="check">${live?'I’m ready: check it':'Check my answer'}</button><button class="btn alt" id="reset">Start over</button><button class="btn alt" id="hint">Hint</button></div>
    <div id="fb" aria-live="polite"></div></div>`;
  let wrongs=0,hinted=false,solved=false,fbk=null,applying=false;
  const fb=h=>{$('#fb').innerHTML=h};
  const hintHtml=()=>`<div class="fb hint"><b>Hint:</b> ${P.hint}</div>`;
  const badHtml=m=>`<div class="fb bad"><b>Not yet.</b> ${m||''}</div>`;
  const ctx={live,win(extra){success(extra)}};
  const wid=W[P.w]($('#wid'),P,ctx);
  if(wid.auto)$('#check').style.display='none';
  const sync=msg=>Live.push({route,stj:JSON.stringify(wid.getState()),wrongs,hinted,solved,fbk,title:P.title,w:P.w},msg);
  function success(extra,quiet){
    if(solved)return;solved=true;fbk=null;
    const q=quiet||applying;
    const pl=cur(),s=Math.max(1,3-Math.min(2,wrongs+(hinted?1:0))),k=pk(T.id,pi),prev=pl.done[k]||0;
    if(!prev)pl.xp+=live?10:25;pl.done[k]=Math.max(prev,s);
    let gemNow=false;
    if(!pl.gems[T.id]&&topicDone(T)){pl.gems[T.id]=true;gemNow=true;pl.xp+=60}
    pl.ts=Date.now();save();header();boom(gemNow?44:22);
    if(!q)sync(`✅ Solved “${P.title}” with ${s} star${s>1?'s':''}${gemNow?' and earned the '+T.name+' gem!':''}`);
    const next=!last?`<a class="btn" href="#play-${T.id}-${pi+1}">${live?'Start the episodes ▶':'Next episode ▶'}</a>`:'';
    $('#check').style.display='none';
    fb(`<div class="fb good"><b>🎉 ${P.win}</b>${extra&&typeof extra==='string'?`<p>${extra}</p>`:''}<div style="margin:6px 0">${starRow(s)}</div>
      ${gemNow?`<div class="gemget"><span>${T.gem}</span><div><b>You earned the ${T.name} gem!</b><br>${T.finale}</div></div>`:''}
      <div class="actions" style="margin-top:10px">${next}<a class="btn alt" href="#topic-${T.id}">Back to ${T.name}</a>${gemNow&&gemCount()===10?'<a class="btn" href="#home">See the Golden Compass 🧭</a>':''}</div></div>`);
  }
  $('#check').onclick=()=>{
    const r=wid.check();
    if(r.ok)return success(r.msg);
    wrongs++;fbk='bad';
    fb(badHtml(r.msg));
    const p=$('.play');p.classList.remove('shake');void p.offsetWidth;p.classList.add('shake');
    sync('Tried “Check”: not yet');
  };
  $('#reset').onclick=()=>{
    wid.reset();fb('');fbk=null;
    if(solved){solved=false;if(!wid.auto)$('#check').style.display=''}
    sync('Started over');
  };
  $('#hint').onclick=()=>{hinted=true;fbk='hint';fb(hintHtml());sync('💡 Asked for a hint')};
  /* the other person changed something: show it here */
  Live.view={apply(d){
    applying=true;
    const s=Live.sess;
    wrongs=s.wrongs;hinted=s.hinted;fbk=s.fbk;
    try{const st=JSON.parse(d.stj||'null');if(st&&typeof st==='object')wid.setState(st)}catch(e){}
    if(!s.solved&&solved){solved=false;if(!wid.auto)$('#check').style.display=''}
    if(fbk==='bad'){const r=wid.check();fb(r.ok?'':badHtml(r.msg))}
    else if(fbk==='hint')fb(hintHtml());
    else if(!s.solved)fb('');
    if(s.solved&&!solved)success(null,true);
    s.wrongs=wrongs;s.hinted=hinted;s.solved=solved;s.fbk=fbk;
    s.stj=JSON.stringify(wid.getState());Live.lastKey=keyOf(s);
    applying=false;
  }};
  const pend=Live.pending&&Live.pending.route===route?Live.pending:null;Live.pending=null;
  const resume=pend||(Live.sess.route===route&&Live.sess.stj?Live.sess:null);
  if(resume)Live.view.apply(resume);else sync(`Opened “${P.title}”`);
  const push=()=>{if(!applying)sync()};
  const mo=new MutationObserver(push);
  mo.observe($('#wid'),{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});
  $('#wid').addEventListener('input',push);
  Cleanup.push(()=>{mo.disconnect();Live.view=null});
}

/* ---------- tutor dashboard ---------- */
const Tutor={room:null,players:{},live:{},sel:null,mirrorKey:'',inst:null,detailSel:null};
const genCode=()=>{const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789',b=new Uint8Array(6);crypto.getRandomValues(b);return [...b].map(x=>a[x%a.length]).join('')};
const ago=ts=>{const s=Math.max(0,(Date.now()-ts)/1000);return s<60?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':Math.round(s/86400)+' d ago'};
const isOnline=L=>L&&Date.now()-(+L.ts||0)<3*60e3;
function pageName(L){
  if(!L)return 'Not seen yet';
  if(L.page==='play'){const T=TOPICS[L.t-1];return T?`${T.icon} ${T.name}: ${L.p===0?'Training ground':'Episode '+L.p}`:'Playing'}
  if(L.page==='topic'){const T=TOPICS[L.t-1];return T?`Browsing ${T.name}`:'Browsing'}
  return L.page==='home'?'On the map':'Looking around';
}
function tutorView(){
  app.innerHTML=`<div class="crumb"><a href="#home">Home</a> › Tutor dashboard</div><div id="tbody"><div class="sticker panel"><p>Loading…</p></div></div>`;
  tutorBoot();
}
async function tutorBoot(){
  const body=()=>(location.hash==='#tutor'&&$('#tbody'))||null;
  try{
    const B=await Cloud.ensureBackend();
    if(!body())return;
    if(!B){body().innerHTML=`<div class="sticker panel"><h2>Online sync is not set up yet</h2><p class="how">Add your Firebase settings to <b>firebase-config.js</b> (see README) to turn on rooms. Until then the site works on one device only.</p></div>`;return}
    const u=B.user();
    if(!u||u.anon){
      body().innerHTML=`<div class="sticker panel"><h2>🎧 Tutor sign-in</h2><p class="how">Tutors sign in with Google so your room stays yours. Students never need to sign in.</p><div class="actions"><button class="btn" id="tsign">Sign in with Google</button></div><div id="terr" class="ferrymsg"></div>${B.mode==='demo'?'<p class="tip">Demo mode: no real sign-in, data stays in this browser.</p>':''}</div>`;
      $('#tsign').onclick=async()=>{try{await B.tutorSignIn();tutorBoot()}catch(e){const t=$('#terr');if(t)t.textContent='Sign-in did not finish. '+(e&&e.code==='auth/popup-blocked'?'Please allow pop-ups for this site and try again.':'Please try again.')}};
      return;
    }
    let tut=await B.get('lq_tutors/'+u.uid),room=tut&&typeof tut.room==='string'?tut.room:null;
    if(!room){room=genCode();await B.set('lq_rooms/'+room,{tutorUid:u.uid,created:Date.now()});await B.set('lq_tutors/'+u.uid,{room})}
    if(!body())return;
    Tutor.room=room;Tutor.players={};Tutor.live={};Tutor.sel=null;Tutor.mirrorKey='';Tutor.inst=null;
    const link=`${location.origin}${location.pathname}?room=${room}`;
    body().innerHTML=`<div class="tgrid">
      <aside class="sticker panel"><h2>🌲 Your room</h2>
        <div class="roomcode"><b id="rc">${room}</b></div>
        <label class="lab" for="invite">Invite link for students</label>
        <input id="invite" readonly value="${esc(link)}"><div class="actions" style="margin-top:8px"><button class="btn small" id="copylink">Copy link</button><button class="btn small alt" id="tout">Sign out</button></div>
        <h3 style="margin:18px 0 8px">Students</h3>
        <div class="actions"><input id="newstu" maxlength="16" autocomplete="off" placeholder="Add a student name"><button class="btn small" id="addstu">Add</button></div><div id="tplayers"><p class="tip">Nobody has joined yet. Send the link above.</p></div></aside>
      <section id="tdetail"><div class="sticker panel"><p class="tip">Pick a player on the left to watch them live.</p></div></section></div>`;
    $('#copylink').onclick=async()=>{const i=$('#invite');try{await navigator.clipboard.writeText(i.value);$('#copylink').textContent='Copied ✓'}catch(e){i.select();$('#copylink').textContent='Press Ctrl+C'}};
    $('#tout').onclick=async()=>{await B.signOut();tutorBoot()};
    const addStu=async()=>{
      const name=$('#newstu').value.trim().slice(0,16);if(!name)return;
      const id=slug(name);
      if(!Tutor.players[id]){const np=cleanPlayer({name,ts:Date.now()});await B.set(`lq_rooms/${room}/players/${id}`,{...np,v:1});Tutor.players[id]=np}
      $('#newstu').value='';Tutor.sel=id;Tutor.mirrorKey='';Tutor.inst=null;tutorDetail(true);tutorRefresh();
    };
    $('#addstu').onclick=()=>addStu().catch(e=>console.warn(e));
    $('#newstu').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addStu().catch(x=>console.warn(x))}};
    const base=`lq_rooms/${room}`;
    const un1=B.onCol(`${base}/players`,m=>{Tutor.players={};for(const id in m){const p=cleanPlayer(m[id]);if(p)Tutor.players[id]=p}tutorRefresh()},e=>console.warn(e));
    const un2=B.onCol(`${base}/live`,m=>{Tutor.live=m||{};tutorRefresh()},e=>console.warn(e));
    Cleanup.push(un1,un2);
  }catch(e){console.warn(e);const b=body();if(b)b.innerHTML=`<div class="sticker panel"><h2>Could not open the dashboard</h2><p class="how">Check your Firebase settings and security rules (see README), then reload.</p></div>`}
}
function tutorRefresh(){
  const box=$('#tplayers');if(!box)return;
  const ids=[...new Set([...Object.keys(Tutor.players),...Object.keys(Tutor.live)])];
  if(!ids.length){box.innerHTML='<p class="tip">Nobody has joined yet. Send the link above.</p>';return}
  ids.sort((a,b)=>(+(Tutor.live[b]||{}).ts||0)-(+(Tutor.live[a]||{}).ts||0));
  box.innerHTML=ids.map(id=>{
    const pl=Tutor.players[id]||{name:(Tutor.live[id]||{}).name||id,done:{},gems:{}},L=Tutor.live[id],on=isOnline(L);
    return `<button class="tcard ${Tutor.sel===id?'sel':''}" data-id="${esc(id)}"><span class="dot ${on?'on':''}"></span><b></b><small></small></button>`}).join('');
  box.querySelectorAll('.tcard').forEach(b=>{
    const id=b.dataset.id,pl=Tutor.players[id]||{name:(Tutor.live[id]||{}).name||id,done:{},gems:{}},L=Tutor.live[id];
    b.querySelector('b').textContent=`${avatarFor(id)} ${String(pl.name||id).slice(0,16)}`;
    b.querySelector('small').textContent=`${isOnline(L)?'Online · ':L?'Last seen '+ago(+L.ts)+' · ':''}${gemCountOf(pl)}/10 gems`;
    b.onclick=()=>{Tutor.sel=id;Tutor.mirrorKey='';Tutor.inst=null;tutorDetail(true);tutorRefresh()};
  });
  if(Tutor.sel)tutorDetail(false);
}
function tutorDetail(full){
  const id=Tutor.sel,box=$('#tdetail');if(!id||!box)return;
  if(full){
    box.innerHTML=`<div class="sticker panel"><h2 id="dname"></h2><div class="chips" id="dstat"></div>
      <div class="actions" style="margin-top:14px"><button class="btn" id="ctrl">🖱️ Join their screen (control together)</button></div>
      <label class="lab" for="slink" style="display:block;margin-top:12px">This student’s own link</label>
      <div class="actions"><input id="slink" readonly><button class="btn small" id="cplink">Copy</button></div></div>
    <div class="sticker panel"><div id="dnow" class="how"></div><div id="tmirror" class="ro mirror"></div></div>
    <div class="sticker panel"><b>Activity</b><ul id="dfeed" class="feed"></ul></div>
    <div class="sticker panel"><b>Send a note to the student</b><div class="actions" style="margin-top:8px"><input id="nmsg" maxlength="200" placeholder="Type a message…"><button class="btn small" id="nsend">Send</button></div>
      <div class="actions"><button class="btn small alt" data-q="Great thinking! Keep going.">👏 Great thinking</button><button class="btn small alt" data-q="Try the Hint button. It’s there to help.">💡 Try the hint</button><button class="btn small alt" data-q="Take your time. Read each clue again.">🐢 Take your time</button></div><div id="nok" class="tip"></div></div>
    <div class="sticker panel"><b>Progress</b><div id="dprog" class="scroll"></div></div>`;
    const send=async msg=>{msg=String(msg).trim().slice(0,200);if(!msg)return;try{await Cloud.B.set(`lq_rooms/${Tutor.room}/notes/${Tutor.sel}`,{msg,ts:Date.now()});$('#nok').textContent='Sent ✓';$('#nmsg').value=''}catch(e){$('#nok').textContent='Could not send. Check your rules.'}};
    $('#nsend').onclick=()=>send($('#nmsg').value);
    $('#nmsg').onkeydown=e=>{if(e.key==='Enter')send(e.target.value)};
    box.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>send(b.dataset.q));
    $('#slink').value=`${location.origin}${location.pathname}?room=${Tutor.room}&s=${id}`;
    $('#cplink').onclick=async()=>{const i=$('#slink');try{await navigator.clipboard.writeText(i.value);$('#cplink').textContent='Copied ✓'}catch(e){i.select();$('#cplink').textContent='Ctrl+C'}};
    $('#ctrl').onclick=()=>enterAs(id);
  }
  const pl=Tutor.players[id]||{name:(Tutor.live[id]||{}).name||id,done:{},gems:{},xp:0},L=Tutor.live[id];
  $('#dname').textContent=`${avatarFor(id)} ${pl.name}`;
  $('#dstat').innerHTML='';
  const chip=t=>{const s=document.createElement('span');s.className='chip';s.textContent=t;$('#dstat').appendChild(s)};
  chip(isOnline(L)?'🟢 Online':L?'⚪ Last seen '+ago(+L.ts):'⚪ Not seen yet');chip(`💎 ${gemCountOf(pl)}/10 gems`);chip(`⚡ ${pl.xp||0} points`);
  const now=$('#dnow');
  if(L&&L.page==='play'){
    const T=TOPICS[L.t-1],P=T&&T.puzzles[L.p];
    now.textContent=`${pageName(L)}${P?': '+P.title:''}`;
    const extra=document.createElement('div');extra.className='chips';
    [`❌ ${+L.wrongs||0} miss${(+L.wrongs||0)===1?'':'es'}`,L.hinted?'💡 Used a hint':'',L.solved?'✅ Solved':''].filter(Boolean).forEach(t=>{const s=document.createElement('span');s.className='chip';s.textContent=t;extra.appendChild(s)});
    now.appendChild(extra);
  }else now.textContent=pageName(L);
  tutorMirror(L);
  const feed=$('#dfeed');feed.innerHTML='';
  ((L&&Array.isArray(L.log))?L.log:[]).slice().reverse().forEach(e=>{const li=document.createElement('li');li.textContent=`${ago(+e.ts)} · ${String(e.m||'').slice(0,120)}`;feed.appendChild(li)});
  if(!feed.children.length){const li=document.createElement('li');li.textContent='No activity yet.';feed.appendChild(li)}
  const rows=TOPICS.map(T=>`<tr><th scope="row">${T.icon} ${T.name}</th><td>${doneCountOf(pl,T)}/${realCount(T)}</td><td>${T.puzzles.slice(1).map((p,i)=>starsOf(pl,T.id,i+1)).map(n=>n?'⭐'.repeat(n):'–').join(' · ')}</td><td>${pl.gems&&pl.gems[T.id]?T.gem:'◇'}</td></tr>`).join('');
  $('#dprog').innerHTML=`<table class="gt"><thead><tr><th>Region</th><th>Done</th><th>Stars</th><th>Gem</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function tutorMirror(L){
  const box=$('#tmirror');if(!box)return;
  const T=L&&TOPICS[(+L.t||0)-1],P=T&&T.puzzles[+L.p];
  if(!L||L.page!=='play'||!P){box.innerHTML='<p class="tip">The student is not in a puzzle right now.</p>';Tutor.mirrorKey='';Tutor.inst=null;return}
  const key=L.t+'-'+L.p;
  if(key!==Tutor.mirrorKey||!Tutor.inst){
    box.innerHTML='';const root=document.createElement('div');box.appendChild(root);
    try{Tutor.inst=W[P.w](root,P,{live:+L.p===0,readonly:true,win(){}})}catch(e){Tutor.inst=null}
    Tutor.mirrorKey=key;
  }
  try{const st=JSON.parse(L.stj||'null');if(st&&Tutor.inst)Tutor.inst.setState(st)}catch(e){}
}

/* ---------- grown-ups ---------- */
let confirmReset=false;
function grownups(){
  const pl=cur();
  const rows=TOPICS.map(T=>`<tr><th scope="row">${T.icon} ${T.name}</th><td>${T.skill}</td><td>${pl?doneCountOf(pl,T)+' of '+realCount(T):'–'}</td><td>${pl?T.puzzles.slice(1).map((p,i)=>starsOf(pl,T.id,i+1)).map(n=>n?'⭐'.repeat(n):'–').join(' · '):'–'}</td></tr>`).join('');
  app.innerHTML=`<div class="crumb"><a href="#home">Home</a> › Grown-ups</div>
  <div class="sticker panel"><h2 style="font-size:1.8rem;margin-bottom:8px">For parents and tutors</h2>
  <p>Puzzle Peak builds logical thinking rather than arithmetic: ordering and comparing, pattern spotting, deduction, truth and lies, planning ahead, balance reasoning, Venn sorting, counting possibilities, spatial rotation and Sudoku-style rules. Every region is open from the start.</p>
  <div class="actions"><a class="btn" href="#tutor">🎧 Tutor dashboard</a></div></div>
  <div class="sticker panel"><h2 style="font-size:1.4rem;margin-bottom:6px">🌲 Room</h2>
  ${Cloud.room?`<p>Connected to room <b>${esc(Cloud.room)}</b> (${esc(Cloud.status==='room'?'synced':Cloud.status)}). Progress and live activity are shared with the tutor.</p><div class="actions"><button class="btn alt" id="leave">Leave this room</button></div>`
   :`<p>Not in a room, so progress stays on this device. Open the invite link your tutor sent, or type the room code here.</p><div class="actions"><input id="rcode" maxlength="12" placeholder="Room code" autocomplete="off"><button class="btn" id="joinr">Join</button></div>`}</div>
  <div class="sticker panel"><h2 style="font-size:1.4rem;margin-bottom:6px">${pl?esc(pl.name)+'’s progress':'Progress'}</h2><div class="scroll"><table class="gt"><thead><tr><th>Region</th><th>Skill</th><th>Episodes done</th><th>Stars by episode</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${pl?`<div class="actions" style="margin-top:18px"><button class="btn alt" id="reset">${confirmReset?'Tap again to erase this player’s progress':'Reset this player'}</button>${confirmReset?'<button class="btn alt" id="cancel">Keep it</button>':''}</div>`:''}</div>`;
  const l=$('#leave');if(l)l.onclick=()=>{Cloud.leave();grownups();header()};
  const j=$('#joinr');if(j)j.onclick=async()=>{const c=$('#rcode').value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12);if(!c)return;LS('lq_room',c);Cloud.room=c;await Cloud.join();grownups();header()};
  const r=$('#reset');if(r)r.onclick=()=>{if(!confirmReset){confirmReset=true;grownups()}else{S.players[S.active]=cleanPlayer({name:pl.name,epoch:Date.now(),ts:Date.now()});save();confirmReset=false;header();grownups()}};
  const c=$('#cancel');if(c)c.onclick=()=>{confirmReset=false;grownups()};
}

function render(soft){
  const h=location.hash.slice(1)||'home';let m;
  Cleanup.splice(0).forEach(f=>{try{f()}catch(e){}});
  header();if(!soft)window.scrollTo(0,0);
  if(h==='tutor'){tutorView();return}
  if(h==='grownups'){confirmReset=false;grownups();return}
  if(h==='who'||!cur()){whoView();return}
  const blank={stj:'',wrongs:0,hinted:false,solved:false,fbk:null,title:'',w:''};
  if((m=h.match(/^topic-(\d+)$/))){Live.pending=null;Live.push({route:'#topic-'+m[1],...blank});topicView(+m[1])}
  else if((m=h.match(/^play-(\d+)-(\d+)$/)))playView(+m[1],+m[2]);
  else{Live.pending=null;Live.push({route:'#home',...blank});home()}
}
addEventListener('hashchange',()=>render());
render();
Cloud.start().then(()=>{header();const h=location.hash;if(h==='#who'||(!cur()&&h!=='#tutor'&&h!=='#grownups'))render(true)});
