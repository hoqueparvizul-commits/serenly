const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.argv[3]||path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'assets',f),'utf8'),old=fs.readFileSync(process.argv[2],'utf8');
function fixture(code){const els={},store=new Map(),session=new Map();const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});const el=s=>els[s]??={innerHTML:'',textContent:'',value:'',isConnected:true,open:false,classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}};
 const c={console,TextEncoder,TextDecoder,btoa,atob,crypto:require('node:crypto').webcrypto,document:{querySelector:el,addEventListener(){}},navigator:{},location:{protocol:'file:'},localStorage:storage(store),sessionStorage:storage(session),window:{scrollTo(){},addEventListener(){},scrollY:0},setTimeout:()=>0,clearTimeout(){}};
 vm.createContext(c);vm.runInContext([read('content.js'),read('daybook.js'),read('private-backup.js'),read('cloud-crypto.js'),code,read('app.js')].join('\n'),c);
 const q=s=>vm.runInContext(s,c);let release,entered;const barrier=new Promise(r=>entered=r),p=new Promise(r=>release=r);let watches=0;
 c.provider={getManifest:async()=>{entered();return p},watch(){watches++;return()=>{watches--}}};q("cloud.adapter={transport:async()=>provider};cloudSetIdentity({uid:'synthetic',name:'Synthetic'});cloudUnlock()");
 el('#cloud-pass').value=el('#cloud-pass2').value='synthetic long passphrase';
 return {q,el,store,session,release,barrier,get watches(){return watches}};
}
(async()=>{let f=fixture(old),run=f.el('#cloud-enable').onclick();await f.barrier;f.q("act('close-modal');act('privacy')");f.release(null);await run;assert(f.q('!!cloud.key'));assert.equal(f.el('#modal').open,false);assert.equal(f.watches,1);console.log('REPRODUCED v23: cancelled unlock activated private sync and closed replacement dialog');
 const fixed=read('cloud-account.js');
 f=fixture(fixed);run=f.el('#cloud-enable').onclick();await f.barrier;f.q("act('close-modal');act('privacy')");const keep=f.el('#modal').innerHTML;f.release(null);await run;assert(!f.q('cloud.key'));assert.equal(f.el('#modal').open,true);assert.equal(f.el('#modal').innerHTML,keep);assert.equal(f.watches,0);assert.equal(f.store.size,0);
 f=fixture(fixed);run=f.el('#cloud-enable').onclick();await f.barrier;f.q("act('close-modal')");f.release(null);await run;assert(!f.q('cloud.key'));assert.equal(f.store.size,0);assert.equal(f.watches,0);
 f=fixture(fixed);run=f.el('#cloud-enable').onclick();await f.barrier;f.release(null);await run;assert(f.q('!!cloud.key'));assert.equal(f.watches,1);assert(!f.el('#modal').open);assert(f.q('cloud.meta.dirty'));
 console.log('PASS abandoned or replaced unlock cannot enable sync, write local metadata, attach listener or close replacement; explicitly confirmed current flow still works');
})().catch(e=>{console.error(e);process.exit(1)});
