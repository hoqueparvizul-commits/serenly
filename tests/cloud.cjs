const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const scripts=['content.js','daybook.js','private-backup.js','cloud-crypto.js','cloud-account.js','app.js'].map(s=>fs.readFileSync(path.join(__dirname,'../assets',s),'utf8')).join('\n');
function instance(){
 const store=new Map(),session=new Map(),els={};let syncSchedules=0;
 const el=s=>els[s]??={innerHTML:'',textContent:'',classList:{add(){},remove(){}},value:'',open:false,isConnected:true,showModal(){this.open=true},close(){this.open=false}};
 const ctx={console,TextEncoder,TextDecoder,btoa,atob,crypto:require('node:crypto').webcrypto,document:{querySelector:el,addEventListener(){}},navigator:{},location:{protocol:'file:'},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},window:{scrollTo(){},addEventListener(){},scrollY:0},setTimeout:(_,delay)=>{if(delay===900)syncSchedules++;return 0},clearTimeout(){}};
 vm.createContext(ctx);vm.runInContext(scripts,ctx);return {ctx,store,session,el,scheduled:()=>syncSchedules,q:s=>vm.runInContext(s,ctx)}
}
const A=instance(),B=instance(),identity={uid:'synthetic-user',email:'synthetic@example.invalid',name:'Synthetic'};let manifest=null,chunks=[],writes=0,listeners=[];
const provider={async getManifest(){return manifest},async read(m){assert.equal(m.revision,manifest.revision);return chunks},async write(rev,s){if(rev!==(manifest?.revision||0))throw Error('SYNC_CONFLICT');manifest=s.manifest;chunks=s.chunks;writes++;for(const cb of listeners)cb(manifest)},watch(fn){listeners.push(fn);return()=>{listeners=listeners.filter(v=>v!==fn)}},async purge(rev){assert.equal(rev,manifest.revision);manifest=null;chunks=[];for(const cb of listeners)cb(null)}};
function connect(x){x.ctx.testIdentity=identity;x.ctx.testProvider=provider;x.q("cloud.adapter={transport:async()=>testProvider,signOut:async()=>cloudSetIdentity(null)};cloudSetIdentity(testIdentity)")}
async function unlock(x){x.q('cloudUnlock()');x.el('#cloud-pass').value='synthetic long passphrase';x.el('#cloud-pass2').value='synthetic long passphrase';await x.el('#cloud-enable').onclick()}
const tick=()=>new Promise(r=>setTimeout(r,45));
(async()=>{
 A.q("save({...base(),name:'private guest marker'})");connect(A);assert.equal(A.q('state.name'),'');assert.equal(writes,0);
 A.q('cloudCopyGuest()');A.el('#confirm').onclick();assert.equal(A.q('state.name'),'private guest marker');assert.equal(JSON.parse(A.store.get('serenly.v1')).name,'private guest marker');assert.equal(writes,0);
 await unlock(A);assert(A.q('!!cloud.key'));await A.q('cloudUpload()');assert.equal(writes,1);assert.equal(manifest.revision,1);assert(!JSON.stringify({manifest,chunks}).includes('private guest marker'));assert(![...A.store.values()].some(s=>s.includes('synthetic long passphrase')));
 connect(B);assert.equal(B.q('state.name'),'');await unlock(B);assert.equal(B.q('state.name'),'private guest marker');assert.equal(writes,1);
 A.q("save({...state,name:'private marker version two'})");await A.q('cloudUpload()');await tick();assert.equal(B.q('state.name'),'private marker version two');assert.equal(manifest.revision,2);
 B.q("save({...state,name:'local conflicting marker'})");A.q("save({...state,name:'another device marker'})");await A.q('cloudUpload()');await tick();assert.equal(B.q('state.name'),'local conflicting marker');assert(B.q('!!cloud.conflict'));assert.equal(manifest.revision,3);
 B.q("cloudChoose('remote')");B.el('#confirm').onclick();assert.equal(B.q('state.name'),'another device marker');assert.equal(B.q('cloud.meta.revision'),3);assert(!B.q('cloud.meta.dirty'));
 // A save during its own pending snapshot must queue another encrypted upload after ACK.
 const originalWrite=provider.write;let release,entered;
 const started=new Promise(r=>entered=r);provider.write=async(...args)=>{entered();await new Promise(r=>release=r);return originalWrite(...args)};
 A.q("save({...state,name:'during upload A'})");const upload=A.q('cloudUpload()');await started;
 A.q("save({...state,name:'during upload B'})");const priorSchedules=A.scheduled();release();await upload;await tick();
 assert(A.q('cloud.meta.dirty'));assert(A.scheduled()>priorSchedules,'new generation scheduled after own listener acknowledgment');
 provider.write=originalWrite;await A.q('cloudUpload()');await tick();assert.equal(B.q('state.name'),'during upload B');assert.equal(manifest.revision,5);
 // Simulate a second same-origin tab modifying the local cache; prevent stale overwrite.
 const key='serenly.v1.account.synthetic-user',external=JSON.parse(B.store.get(key));external.payload.name='other tab marker';B.store.set(key,JSON.stringify(external));
 assert.equal(B.q("save({...state,name:'stale tab overwrite'})"),false);assert.equal(JSON.parse(B.store.get(key)).payload.name,'other tab marker');
 B.store.set(key,JSON.stringify({...external,payload:JSON.parse(B.q('JSON.stringify(state)'))}));
 B.q("save({...state,name:'dirty before logout'});cloudSetIdentity(null)");assert.equal(B.q('state.name'),'');assert.equal(JSON.parse(B.store.get('serenly.v1.account.synthetic-user')).payload.name,'dirty before logout');assert(!B.q('cloud.key'));
 A.q("cloudSetIdentity(null)");assert.equal(A.q('state.name'),'private guest marker');A.q("cloudSetIdentity({uid:'different-synthetic',name:'Other'})");assert.equal(A.q('state.name'),'');assert(!A.q('cloud.key'));
 // Real WebCrypto rejects UID, revision, ciphertext and wrong-passphrase substitutions.
 const C=instance();C.ctx.m=manifest;C.ctx.parts=chunks;C.ctx.uid=identity.uid;
 const ok=await C.q("backupKey('synthetic long passphrase',unb64(m.salt,16)).then(k=>openCloud(m,parts,k,uid))");assert.equal(ok.name,'during upload B');
 await assert.rejects(C.q("backupKey('different passphrase',unb64(m.salt,16)).then(k=>openCloud(m,parts,k,uid))"));
 await assert.rejects(C.q("backupKey('synthetic long passphrase',unb64(m.salt,16)).then(k=>openCloud(m,parts,k,'wrong-user'))"));
 await assert.rejects(C.q("backupKey('synthetic long passphrase',unb64(m.salt,16)).then(k=>openCloud({...m,revision:m.revision+1},parts,k,uid))"));
 const tampered=chunks.slice();tampered[0]=(tampered[0][0]==='A'?'B':'A')+tampered[0].slice(1);C.ctx.bad=tampered;await assert.rejects(C.q("backupKey('synthetic long passphrase',unb64(m.salt,16)).then(k=>openCloud(m,bad,k,uid))"));
 console.log('PASS: opt-in only; guest/account isolation; encrypted snapshot, two-context controller conflict/restore/sign-out; no passphrase persistence; wrong passphrase, UID/revision/ciphertext tamper rejected.');
})().catch(e=>{console.error(e);process.exitCode=1});
