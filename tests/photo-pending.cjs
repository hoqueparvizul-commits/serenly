const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=process.argv[2]||path.resolve(__dirname,'..'),old=process.argv[3]==='old';
const scripts=['content.js','daybook.js','private-backup.js','cloud-crypto.js','cloud-account.js','app.js'].map(s=>fs.readFileSync(path.join(root,'assets',s),'utf8')).join('\n');
const els={},store=new Map(),pending=[],el=s=>els[s]??={innerHTML:'',textContent:'',classList:{add(){},remove(){}},value:'',open:false,isConnected:true,showModal(){this.open=true},close(){this.open=false}};
const validPhoto='data:image/jpeg;base64,/9j/2Q==';
const doc={querySelector:el,addEventListener(){},createElement:k=>{assert.equal(k,'canvas');return {getContext:()=>({fillRect(){},drawImage(){}}),toDataURL:()=>validPhoto}}};
const ctx={console:{...console,warn(){}},TextEncoder,TextDecoder,btoa,atob,crypto:require('node:crypto').webcrypto,document:doc,navigator:{},location:{protocol:'file:'},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},window:{scrollTo(){},addEventListener(){},scrollY:0},setTimeout:()=>0,clearTimeout(){},createImageBitmap:()=>new Promise(r=>pending.push(()=>r({width:100,height:100,close(){}})))};
vm.createContext(ctx);vm.runInContext(scripts,ctx);const q=s=>vm.runInContext(s,ctx);
const start=()=>q("act('new-journal');act('journal-mood');act('choose-mood:3');act('journal-tags');act('journal-write');draft.text='Synthetic photo attachment'");
const pick=()=>q("addPhotos([{type:'image/jpeg',size:10}])");
;(async()=>{
 start();const p=pick();assert.equal(pending.length,1);
 q("act('save-entry')");
 if(old){assert.equal(JSON.parse(store.get('serenly.v1')).entries[0].photos.length,0);assert.equal(q('draft'),null);pending.shift()();await p;console.log('REPRODUCED: v9 saves before selected photo decoding and silently loses attachment.');return;}
 assert.equal(store.get('serenly.v1'),undefined);assert.equal(q('draft.text'),'Synthetic photo attachment');assert.match(el('#main').innerHTML,/Preparing photos/);assert.match(el('#main').innerHTML,/data-act="save-entry" disabled/);
 await pick();assert.equal(pending.length,1);pending.shift()();await p;assert.equal(q('draft.photos.length'),1);assert.equal(q('photosPending()'),false);
 q("act('save-entry')");let saved=JSON.parse(store.get('serenly.v1'));assert.equal(saved.entries.length,1);assert.equal(saved.entries[0].photos[0],validPhoto);
 start();q("draft.photos=Array(8).fill('"+validPhoto+"')");let a=pick();await pick();assert.equal(pending.length,1);pending.shift()();await a;assert.equal(q('draft.photos.length'),9);await pick();assert.equal(pending.length,0);
 const pre=store.get('serenly.v1');start();let stale=pick();q("let oldId=draft.id;newDraft({id:oldId,date:today(),mood:3,tags:{feelings:[],place:[],people:[],activity:[]},text:'New draft',audio:'',photos:[]});");pending.shift()();await stale;assert.equal(q('draft.photos.length'),0);assert.equal(q('draft.text'),'New draft');assert.equal(store.get('serenly.v1'),pre);
 console.log('PASS deferred attachment saves only on completion, double picker/capacity guard, no old same-ID draft mutation, ordinary save retains photo.');
})().catch(e=>{console.error(e);process.exitCode=1});
