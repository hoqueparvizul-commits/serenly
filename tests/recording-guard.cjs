'use strict';
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..')),old=process.argv[3]==='old';
function fixture(root){
 const scripts=['content.js','daybook.js','private-backup.js','cloud-crypto.js','cloud-account.js','app.js'].map(s=>fs.readFileSync(path.join(root,'assets',s),'utf8')).join('\n');
 const els={},store=new Map(),requests=[],recorders=[],readers=[],windowEvents={},timers=new Map();let timer=0;
 const el=s=>els[s]??={innerHTML:'',textContent:'',classList:{add(){},remove(){}},value:'',open:false,isConnected:true,showModal(){this.open=true},close(){this.open=false}};
 const stream=()=>{let stops=0;const track={stop(){stops++}};return{getTracks:()=>[track],get stopped(){return stops>0}}};
 class Recorder{
  constructor(stream,opts){this.stream=stream;this.mimeType=opts?.mimeType||'audio/webm';this.state='inactive';recorders.push(this)}
  static isTypeSupported(){return true}
  start(){this.state='recording'}
  stop(){this.state='inactive'} // native stop event explicitly delivered later
  finish(){this.ondataavailable?.({data:new Blob(['synthetic'],{type:this.mimeType})});this.onstop?.()}
 }
 class Reader{constructor(){readers.push(this)}readAsDataURL(){this.requested=true}finish(){this.result='data:audio/webm;base64,YQ==';this.onload?.()}fail(){this.onerror?.()}}
 const doc={querySelector:el,addEventListener(){}};
 const ctx={console:{...console,warn(){}},TextEncoder,TextDecoder,btoa,atob,crypto:require('node:crypto').webcrypto,document:doc,navigator:{mediaDevices:{getUserMedia:()=>new Promise((resolve,reject)=>requests.push({resolve,reject}))}},location:{protocol:'file:'},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},window:{scrollTo(){},addEventListener(k,f){windowEvents[k]=f},scrollY:0},setTimeout(f){timers.set(++timer,f);return timer},clearTimeout(id){timers.delete(id)},MediaRecorder:Recorder,Blob,FileReader:Reader};
 vm.createContext(ctx);vm.runInContext(scripts,ctx);const q=s=>vm.runInContext(s,ctx);
 return{q,el,store,requests,recorders,readers,stream,windowEvents,timers};
}
(async()=>{
 if(old){
  const x=fixture(base);x.q("act('new-journal')");const first=x.q("act('record')"),second=x.q("act('record')");assert.equal(x.requests.length,2);const a=x.stream(),b=x.stream();x.requests[0].resolve(a);await first;x.requests[1].resolve(b);await second;assert.equal(x.recorders.length,2);x.q("tab('home')");x.recorders[1].finish();assert.equal(b.stopped,true);assert.equal(a.stopped,false);console.log('REPRODUCED v10: repeated tap during permission leaves orphaned active microphone stream.');
  const y=fixture(base);y.q("act('new-journal')");const p=y.q("act('record')");y.q("tab('home');act('new-journal')");const stale=y.stream();y.requests[0].resolve(stale);await p;assert.equal(stale.stopped,false);assert.equal(y.recorders.length,1);assert.equal(y.q("recording.owner===draft.id"),true);console.log('REPRODUCED v10: prior composer microphone request starts recording in replacement draft.');return
 }
 const x=fixture(base);x.q("act('new-journal')");const a=x.q("act('record')"),b=x.q("act('record')");await b;assert.equal(x.requests.length,1);assert.match(x.el('#main').innerHTML,/Requesting microphone/);assert.match(x.el('#main').innerHTML,/aria-label="Requesting microphone" disabled/);const s=x.stream();x.requests[0].resolve(s);await a;assert.equal(x.recorders.length,1);assert.equal(x.q('recording.owner===draft'),true);assert.match(x.el('#main').innerHTML,/Stop recording/);
 x.q("act('record')");assert.equal(x.q('recording.stopping'),true);assert.match(x.el('#main').innerHTML,/Preparing recording/);x.q("act('record')");assert.equal(x.requests.length,1);
 x.recorders[0].finish();assert.equal(s.stopped,true);assert.equal(x.readers.length,1);assert.equal(x.q('recording.stopping'),true);
 x.readers[0].finish();assert.equal(x.q('recording'),null);assert.equal(x.q('route.page'),'journal-mood');assert.equal(x.q("draft.audio"),'data:audio/webm;base64,YQ==');
 x.q("act('choose-mood:3');act('journal-tags');act('journal-write');act('save-entry')");assert.equal(JSON.parse(x.store.get('serenly.v1')).entries[0].audio,'data:audio/webm;base64,YQ==');
 // A pending request must release any eventual stream when navigating even back to the same draft object.
 const y=fixture(base);y.q("act('new-journal')");const stale=y.q("act('record')");y.q("act('journal-mood');back()");assert.equal(y.q('recordingRequest'),null);const staleStream=y.stream();y.requests[0].resolve(staleStream);await stale;assert.equal(staleStream.stopped,true);assert.equal(y.recorders.length,0);assert.equal(y.q('draft.audio'),'');
 // Old stop and file read must not affect new recording (including same saved ID).
 let p=y.q("act('record')"),aStream=y.stream();y.requests[1].resolve(aStream);await p;y.q("let sameId=draft.id;act('record');tab('journal');newDraft({id:sameId,date:today(),mood:3,tags:{feelings:[],place:[],people:[],activity:[]},text:'New draft',audio:'',photos:[]});goto('journal-prompt')");
 assert.equal(aStream.stopped,true);p=y.q("act('record')");let newStream=y.stream();y.requests[2].resolve(newStream);await p;const current=y.q('recording');
 y.recorders[0].finish();assert.equal(y.q('recording'),current);assert.equal(newStream.stopped,false);assert.equal(y.readers.length,0);assert.equal(y.q('draft.audio'),'');
 y.q("act('record')");y.recorders[1].finish();assert.equal(y.readers.length,1);let reader=y.readers[0];y.q("tab('journal');act('new-journal')");reader.finish();assert.equal(y.q('draft.audio'),'');assert.equal(y.q('route.page'),'journal-prompt');assert.equal(y.q('recording'),null);
 // Identity switch and page exit release pending or active microphone without touching journal.
 const z=fixture(base);z.q("act('new-journal')");let z1=z.q("act('record')");z.q("cloudSetIdentity({uid:'synthetic-other',name:'Other'})");let zstream=z.stream();z.requests[0].resolve(zstream);await z1;assert.equal(zstream.stopped,true);assert.equal(z.q('draft'),null);assert.equal(z.recorders.length,0);
 z.q("tab('journal');act('new-journal')");z1=z.q("act('record')");zstream=z.stream();z.requests[1].resolve(zstream);await z1;z.windowEvents.pagehide();assert.equal(zstream.stopped,true);assert.equal(z.q('recording'),null);z.windowEvents.pageshow({persisted:true});assert.match(z.el('#main').innerHTML,/Record voice/);z.recorders[0].finish();assert.equal(z.readers.length,0);assert.equal(z.store.get('serenly.v1'),undefined);
 // Permission denial and media error restore the button and end the stream.
 const w=fixture(base);w.q("act('new-journal')");let d=w.q("act('record')");w.requests[0].reject(Error('denied'));await d;assert.equal(w.q('recordingRequest'),null);assert.match(w.el('#main').innerHTML,/Record voice/);d=w.q("act('record')");const err=w.stream();w.requests[1].resolve(err);await d;w.recorders[0].onerror();assert.equal(err.stopped,true);assert.equal(w.q('recording'),null);assert.match(w.el('#main').innerHTML,/Record voice/);
 console.log('PASS repeated pending tap, navigation/identity/pagehide cancellation, same-ID stale callbacks, one normal attachment/save, error handling; synthetic streams only.');
})().catch(e=>{console.error(e);process.exitCode=1});
