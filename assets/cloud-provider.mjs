// Serenly-only account and encrypted snapshot transport. No wellness plaintext leaves this module.
const SDK='https://www.gstatic.com/firebasejs/13.5.1/';
const CONFIG=Object.freeze({apiKey:'AIzaSyDB70qSuCr3jmE7bAPieLDR21TX3X_pX50',authDomain:'serenly-wellness.firebaseapp.com',projectId:'serenly-wellness',storageBucket:'serenly-wellness.firebasestorage.app',messagingSenderId:'509359225172',appId:'1:509359225172:web:86b76c450f45c8023770c1'});
const APP_NAME='serenly-wellness-v1';
export async function verifiedIdentity(auth,api,user){
 if(!user||auth.currentUser!==user||user.isAnonymous||!user.emailVerified||!user.providerData?.some(p=>p.providerId==='google.com'))return null;
 const token=await api.getIdTokenResult(user),expires=Date.parse(token.expirationTime);
 if(auth.currentUser!==user||token.signInProvider!=='google.com'||token.claims?.email_verified!==true||token.claims?.sub!==user.uid||!Number.isFinite(expires)||expires<=Date.now()||!/^[A-Za-z0-9_-]{1,128}$/.test(user.uid))return null;
 return {uid:user.uid,email:user.email||'',name:user.displayName||'',expires};
}
export async function prepareAccount(load=()=>Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js')])){
 const [a,b]=await load(),app=a.getApps().find(x=>x.name===APP_NAME)||a.initializeApp(CONFIG,APP_NAME);
 if(app.options.projectId!==CONFIG.projectId||app.options.appId!==CONFIG.appId)throw Error('Unexpected Serenly project');
 const auth=b.getAuth(app);await b.setPersistence(auth,b.browserSessionPersistence);
 const provider=new b.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 return {watch(fn,err){let generation=0,alive=true,last=null,expiryTimer;const check=user=>{clearTimeout(expiryTimer);const g=++generation;if(last&&last!==user?.uid){last=null;fn(null)};Promise.resolve(verifiedIdentity(auth,b,user)).then(id=>{if(!alive||g!==generation)return;last=id?.uid||null;fn(id);if(id)expiryTimer=setTimeout(()=>{if(alive&&generation===g){last=null;fn(null);void b.getIdTokenResult(user,true).then(()=>{if(alive&&generation===g)check(auth.currentUser)}).catch(e=>{if(alive&&generation===g)err(e)})}},Math.max(1,id.expires-Date.now()))}).catch(e=>{if(alive&&g===generation){last=null;fn(null);err(e)}})};const off=b.onIdTokenChanged(auth,check,e=>{clearTimeout(expiryTimer);generation++;if(alive){last=null;fn(null);err(e)}});return()=>{alive=false;generation++;clearTimeout(expiryTimer);off()}},
 signIn(){return b.signInWithPopup(auth,provider).then(()=>undefined)},signOut(){return b.signOut(auth)},
 async transport(uid){const f=await import(SDK+'firebase-firestore.js');return makeTransport(f.getFirestore(app),f,()=>auth.currentUser?.uid,uid)}};
}
export function makeTransport(db,f,currentUid,uid){
 const ensure=()=>{if(currentUid()!==uid)throw Error('Account changed')};
 const manifest=f.doc(db,'serenlyUsers',uid),chunk=i=>f.doc(db,'serenlyUsers',uid,'chunks',String(i));
 async function getManifest(){ensure();const s=await f.getDocFromServer(manifest);ensure();return s.exists()?s.data():null}
 return {getManifest,async read(m){ensure();if(!m||!Number.isInteger(m.parts)||m.parts<1||m.parts>12)throw Error('Invalid cloud snapshot');
 const rows=await Promise.all(Array.from({length:m.parts},(_,i)=>f.getDocFromServer(chunk(i))));ensure();
 if(rows.some(s=>!s.exists()||s.data().revision!==m.revision))throw Error('Snapshot changed; try again');
 const current=await getManifest();if(!current||current.revision!==m.revision||current.iv!==m.iv)throw Error('Snapshot changed; try again');
 return rows.map(s=>s.data().data)},
 async write(expected,sealed){ensure();return f.runTransaction(db,async tx=>{ensure();const prev=await tx.get(manifest),old=prev.exists()?prev.data():null;if((old?.revision||0)!==expected)throw Error('SYNC_CONFLICT');if(sealed.manifest.revision!==expected+1)throw Error('Invalid new revision');if(old&&old.salt!==sealed.manifest.salt)throw Error('SYNC_CONFLICT');for(let i=0;i<sealed.chunks.length;i++)tx.set(chunk(i),{revision:sealed.manifest.revision,data:sealed.chunks[i]});for(let i=sealed.chunks.length;i<(old?.parts||0);i++)tx.delete(chunk(i));tx.set(manifest,sealed.manifest);return sealed.manifest.revision})},
 watch(fn,err){ensure();return f.onSnapshot(manifest,{includeMetadataChanges:true},s=>{if(currentUid()===uid&&!s.metadata.fromCache&&!s.metadata.hasPendingWrites)fn(s.exists()?s.data():null)},err)},
 async purge(expected){ensure();return f.runTransaction(db,async tx=>{ensure();const p=await tx.get(manifest),m=p.exists()?p.data():null;if((m?.revision||0)!==expected)throw Error('SYNC_CONFLICT');for(let i=0;i<(m?.parts||0);i++)tx.delete(chunk(i));if(m)tx.delete(manifest)})}};
}
