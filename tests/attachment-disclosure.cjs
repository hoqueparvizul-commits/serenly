'use strict';
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const oldApp=fs.readFileSync(process.argv[2],'utf8'),oldDay=fs.readFileSync(process.argv[3],'utf8');
function fixture(app,db){const els={},get=s=>els[s]??={innerHTML:'',textContent:'',classList:{add(){},remove(){}},open:false,showModal(){this.open=true},close(){this.open=false}};
const c={console,crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,btoa,atob,document:{querySelector:get,addEventListener(){}},navigator:{},location:{protocol:'file:'},localStorage:{getItem(){return null},setItem(){}},window:{scrollTo(){},addEventListener(){}},setTimeout:()=>0,clearTimeout(){}};
vm.createContext(c);vm.runInContext(read('assets/content.js')+'\n'+db+'\n'+read('assets/private-backup.js')+'\n'+read('assets/cloud-crypto.js')+'\n'+app,c);return s=>vm.runInContext(s,c)}
(async()=>{
const a=fixture(oldApp,oldDay),b=fixture(read('assets/app.js'),read('assets/daybook.js'));
for(const q of [a,b])q("newDraft();draft.mood=3;draft.text='synthetic reflection';draft.photos=['data:image/jpeg;base64,YQ=='];draft.audio='data:audio/webm;base64,YQ=='");
assert.match(a('journalWrite()'),/Compressed and kept on this device/);assert.match(a('journalWrite()'),/Saved locally on this device/);
const html=b('journalWrite()');assert.match(html,/Compressed in your browser. Included in encrypted sync if enabled/);assert.match(html,/If you enable encrypted sync, saved entries and supported attachments can also sync to your Google account/);assert.doesNotMatch(html,/kept on this device/);
const encrypted=await b("(async()=>{const salt=b64(crypto.getRandomValues(new Uint8Array(16))),key=await backupKey('synthetic passphrase',unb64(salt,16));const payload=validate({...base(),entries:[draft]});const sealed=await sealCloud(payload,key,'synthetic-account',1,salt);const restored=await openCloud(sealed.manifest,sealed.chunks,key,'synthetic-account');return {sealed,restored}})()");
assert(!JSON.stringify(encrypted.sealed).includes('synthetic reflection'));assert(!JSON.stringify(encrypted.sealed).includes('data:image/jpeg'));assert.equal(encrypted.restored.entries[0].photos[0],'data:image/jpeg;base64,YQ==');assert.equal(encrypted.restored.entries[0].audio,'data:audio/webm;base64,YQ==');assert.equal(encrypted.restored.entries[0].text,'synthetic reflection');
console.log('PASS actual v14 composer misleading copy reproduced; new visible opt-in disclosure and actual supported attachment encrypted roundtrip.');
})().catch(e=>{console.error(e);process.exitCode=1});
