const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.argv[3]||path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'assets',f),'utf8'),old=fs.readFileSync(process.argv[2],'utf8'),fixed=process.argv[4]?fs.readFileSync(process.argv[4],'utf8'):read('cloud-account.js');
function fixture(code,corrupt=false){
 const els={},store=new Map(),session=new Map();let blocked=false;const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(blocked&&m===store)throw Error('quota');m.set(k,v)},removeItem:k=>m.delete(k)}),el=s=>els[s]??={innerHTML:'',textContent:'',value:'',isConnected:true,open:false,classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}};
 const c={console,TextEncoder,TextDecoder,btoa,atob,crypto:require('node:crypto').webcrypto,document:{querySelector:el,addEventListener(){}},navigator:{},location:{protocol:'file:'},localStorage:storage(store),sessionStorage:storage(session),window:{scrollTo(){},addEventListener(){},scrollY:0},setTimeout:()=>0,clearTimeout(){}};
 vm.createContext(c);vm.runInContext([read('content.js'),read('daybook.js'),read('private-backup.js'),read('cloud-crypto.js'),code,read('app.js')].join('\n'),c);const q=s=>vm.runInContext(s,c);
 if(corrupt)store.set('serenly.v1.account.synthetic','{corrupt');
 else q("let seed=base();seed.name='Original';cloudWrite('synthetic',seed,7,false)");
 q("cloudSetIdentity({uid:'synthetic',name:'Synthetic'});cloudResetLocal()");
 return {q,store,el,confirm:()=>el('#confirm').onclick(),block:()=>{blocked=true},raw:()=>store.get('serenly.v1.account.synthetic'),writeOther:()=>q("let other=base();other.name='Other tab';cloudWrite('synthetic',other,7,true)")};
}
let f=fixture(old);f.writeOther();let newer=f.raw();f.confirm();assert.notEqual(f.raw(),newer);console.log('REPRODUCED v25 reset overwrites newer local data after confirmation opens');
f=fixture(fixed);f.writeOther();newer=f.raw();f.confirm();assert.equal(f.raw(),newer);assert.equal(f.q('cloud.meta.revision'),7);assert.equal(f.el('#modal').open,true);
f=fixture(fixed);f.block();let prior=f.raw();f.confirm();assert.equal(f.raw(),prior);assert.equal(f.q('cloud.meta.revision'),7);assert.equal(f.el('#modal').open,true);
f=fixture(fixed);f.confirm();assert.equal(f.q('cloud.meta.revision'),0);assert.equal(f.q('state.name'),f.q('base().name'));assert.equal(f.el('#modal').open,false);
f=fixture(fixed,true);assert.equal(f.q('cloud.storageBlocked'),true);f.confirm();assert.equal(f.q('cloud.storageBlocked'),false);assert.equal(f.q('state.name'),f.q('base().name'));assert.equal(JSON.parse(f.raw()).revision,0);
f=fixture(fixed);f.q("cloudSetIdentity({uid:'other',name:'Other'})");prior=f.raw();f.confirm();assert.equal(f.raw(),prior);assert.equal(f.q('cloud.identity.uid'),'other');
console.log('PASS cross-tab newer data, quota rejection, normal explicit reset, corrupt-storage recovery and stale account confirmation. Synthetic only.');
