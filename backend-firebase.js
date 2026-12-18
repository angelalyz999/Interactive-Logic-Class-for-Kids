/* Firebase backend (ES module). Loaded only when firebase-config.js sets window.FIREBASE_CONFIG. */
import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged,signInAnonymously,GoogleAuthProvider,signInWithPopup,signOut} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,onSnapshot,collection} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export async function create(cfg){
  const app=getApps().length?getApp():initializeApp(cfg);
  const auth=getAuth(app),db=getFirestore(app);
  let user=null;
  await new Promise(res=>{const off=onAuthStateChanged(auth,u=>{user=u;off();res()})});
  onAuthStateChanged(auth,u=>{user=u});
  const info=()=>user?{uid:user.uid,anon:user.isAnonymous,name:user.displayName||''}:null;
  return {
    mode:'firebase',
    user:info,
    ensureAnon:async()=>{if(!auth.currentUser)await signInAnonymously(auth);user=auth.currentUser;return user.uid},
    tutorSignIn:async()=>{const r=await signInWithPopup(auth,new GoogleAuthProvider());user=r.user;return r.user.uid},
    signOut:async()=>{await signOut(auth);user=null},
    set:(p,d)=>setDoc(doc(db,p),d),
    get:async p=>{const s=await getDoc(doc(db,p));return s.exists()?s.data():null},
    onDoc:(p,cb,err)=>onSnapshot(doc(db,p),s=>cb(s.exists()?s.data():null),err),
    onCol:(p,cb,err)=>onSnapshot(collection(db,p),s=>{const m={};s.forEach(d=>{m[d.id]=d.data()});cb(m)},err)
  };
}
