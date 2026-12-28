'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const before=fs.readFileSync(process.argv[2],'utf8'),after=fs.readFileSync(process.argv[3]||'assets/cloud-account.js','utf8');
async function run(src,mode,switched){
 const a=src.indexOf('async function cloudUpload('),b=src.indexOf('function cloudAfterRender(',a);assert(a>=0&&b>a);
 let resolveManifest,rejectManifest,enter;const started=new Promise(r=>enter=r),pending=new Promise((r,j)=>{resolveManifest=r;rejectManifest=j});
 const events=[],provider={write:async()=>{throw Error('SYNC_CONFLICT')},getManifest:()=>{enter();return pending}};
 const local={name:'synthetic A'},cloud={identity:{uid:'A'},epoch:3,generation:0,meta:{revision:4,dirty:true},provider,key:{},salt:'salt',uploading:false,conflict:null,pending:null};
 const ctx={cloud,copy:()=>({...local}),state:local,sealCloud:async()=>({}),cloudStatus:s=>events.push(s),cloudReceive:async(m,e)=>events.push(['receive',m.revision,e]),cloudSchedule:()=>events.push('schedule'),cloudLock:()=>{cloud.epoch++;cloud.key=null;cloud.pending=null;events.push('lock')}};
 vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);
 const upload=ctx.cloudUpload();await started;
 if(switched){cloud.identity={uid:'B'};cloud.epoch++;cloud.key=null;cloud.provider=null;cloud.uploading=false;events.push('B ready')}
 if(mode==='reject')rejectManifest(Error('offline'));else resolveManifest(mode==='none'?null:{revision:5});
 await upload;return {events,cloud,local};
}
(async()=>{
 for(const mode of ['resolve','reject','none']){
  const old=await run(before,mode,true);assert.equal(old.events.at(-1),'Another device changed the journal; checking versions.');
  const next=await run(after,mode,true);assert.deepEqual(next.events,['Encrypting and syncing…','B ready']);assert.equal(next.cloud.identity.uid,'B');assert.equal(next.cloud.pending,null);assert.equal(next.cloud.uploading,false);assert.equal(next.local.name,'synthetic A');
 }
 for(const mode of ['resolve','reject','none']){
  const old=await run(before,mode,false),next=await run(after,mode,false);assert.deepEqual(next.events,old.events);assert.equal(next.cloud.uploading,old.cloud.uploading);assert.equal(next.cloud.identity.uid,'A');
 }
 console.log('PASS v26 stale conflict responses reproduced; v27 ignores old account success, failure and missing copy; same-account behavior unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1});
