const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=process.argv[2]||path.resolve(__dirname,'..'),app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8'),baseline=process.argv[3]==='old';
const scripts=['content.js','daybook.js','private-backup.js','cloud-crypto.js','cloud-account.js'].map(s=>fs.readFileSync(path.join(root,'assets',s),'utf8')).join('\n')+'\n'+app;
const store=new Map();
function tab(){const els={},session=new Map(),el=s=>els[s]??={innerHTML:'',textContent:'',classList:{add(){},remove(){}},value:'',open:false,isConnected:true,showModal(){this.open=true},close(){this.open=false}};
 const ctx={console:{...console,warn(){}},TextEncoder,TextDecoder,btoa,atob,crypto:require('node:crypto').webcrypto,document:{querySelector:el,addEventListener(){}},navigator:{},location:{protocol:'file:'},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},window:{scrollTo(){},addEventListener(){},scrollY:0},setTimeout:()=>0,clearTimeout(){}};
 vm.createContext(ctx);vm.runInContext(scripts,ctx);return {q:s=>vm.runInContext(s,ctx),el};
}
const A=tab(),B=tab(),key='serenly.v1';
A.q("act('new-journal');act('journal-mood');act('choose-mood:3');act('journal-tags');act('journal-write');draft.text='new entry A';act('save-entry')");
assert.equal(JSON.parse(store.get(key)).entries[0].text,'new entry A');
B.q("act('new-journal');act('journal-mood');act('choose-mood:4');act('journal-tags');act('journal-write');draft.text='stale draft B';act('save-entry')");
if(baseline){assert.equal(JSON.parse(store.get(key)).entries[0].text,'stale draft B');assert.equal(JSON.parse(store.get(key)).entries.length,1);console.log('REPRODUCED: exact v8 stale guest tab overwrites the prior journal entry.');process.exit(0)}
assert.equal(JSON.parse(store.get(key)).entries[0].text,'new entry A');assert.equal(B.q('draft.text'),'stale draft B');assert.match(B.el('#toast').textContent,/another tab|changed/i);
const C=tab();C.q("act('new-journal');act('journal-mood');act('choose-mood:2');act('journal-tags');act('journal-write');draft.text='new entry C';act('save-entry')");assert.equal(JSON.parse(store.get(key)).entries.length,2);
store.set(key,'{corrupt');const D=tab();assert.equal(D.q("save({...base(),name:'cannot overwrite'})"),false);assert.equal(store.get(key),'{corrupt');
store.delete(key);const E=tab();assert.equal(E.q("save({...base(),name:'first valid guest save'})"),true);assert.equal(E.q("save({...state,name:'second valid guest save'})"),true);
E.q("cloudSetIdentity({uid:'synthetic-user',name:'Other'})");E.q("save({...state,name:'account copy'})");assert.equal(JSON.parse(store.get(key)).name,'second valid guest save');
E.q("cloudSetIdentity(null)");assert.equal(E.q("save({...state,name:'guest after sign-out'})"),true);assert.equal(JSON.parse(store.get(key)).name,'guest after sign-out');
console.log('PASS guest stale journal retained, normal same-tab save, repeated saves, corrupt storage blocked, distinct signed-in workspace and guest return.');
