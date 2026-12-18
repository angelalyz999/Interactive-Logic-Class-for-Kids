/* Demo backend: same interface as backend-firebase.js, but data lives in this browser (localStorage).
   Two tabs of the same browser can play the roles of tutor and student, which is handy for trying things out. */
(function(){
  const KEY='lq_demo_db';
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return {}}};
  const write=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}};
  const subs=new Set(),notify=()=>subs.forEach(f=>f());
  addEventListener('storage',e=>{if(e.key===KEY)notify()});
  const SS=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
  let uid=SS('lq_demo_uid');if(!uid){uid='demo-'+Math.random().toString(36).slice(2,9);SS('lq_demo_uid',uid)}
  let tutor=SS('lq_demo_tutor')==='1';
  const clone=x=>x===undefined||x===null?null:JSON.parse(JSON.stringify(x));
  window.LQ_DemoBackend={
    mode:'demo',
    user:()=>({uid:tutor?'demo-tutor':uid,anon:!tutor,name:tutor?'Demo tutor':''}),
    ensureAnon:async()=>uid,
    tutorSignIn:async()=>{tutor=true;SS('lq_demo_tutor','1');return 'demo-tutor'},
    signOut:async()=>{tutor=false;SS('lq_demo_tutor','0')},
    set:async(p,d)=>{const o=read();o[p]=clone(d);write(o);notify()},
    get:async p=>clone(read()[p]),
    onDoc(p,cb){let last;const f=()=>{const v=JSON.stringify(read()[p]||null);if(v!==last){last=v;cb(clone(read()[p]))}};subs.add(f);setTimeout(f,0);return()=>subs.delete(f)},
    onCol(p,cb){let last;const f=()=>{const o=read(),m={};for(const k in o){if(k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/'))m[k.slice(p.length+1)]=o[k]}const v=JSON.stringify(m);if(v!==last){last=v;cb(clone(m))}};subs.add(f);setTimeout(f,0);return()=>subs.delete(f)}
  };
})();
