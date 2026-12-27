import assert from 'node:assert/strict';
import {verifiedIdentity,prepareAccount} from '../assets/cloud-provider.mjs';
const user={uid:'synthetic-user',email:'synthetic@example.invalid',emailVerified:true,providerData:[{providerId:'google.com'}],displayName:'Synthetic'};
const auth={currentUser:user};
const token={signInProvider:'google.com',claims:{email_verified:true,sub:user.uid},expirationTime:new Date(Date.now()+60000).toISOString()};
let value=token;
const api={getIdTokenResult:async()=>value};
assert.equal((await verifiedIdentity(auth,api,user)).uid,user.uid);
for(const expirationTime of ['not-a-date','',new Date(Date.now()-1000).toISOString()]){value={...token,expirationTime};assert.equal(await verifiedIdentity(auth,api,user),null)}
value={...token,signInProvider:'password'};assert.equal(await verifiedIdentity(auth,api,user),null);
value={...token,claims:{...token.claims,sub:'wrong-user'}};assert.equal(await verifiedIdentity(auth,api,user),null);
value={...token,claims:{...token.claims,email_verified:false}};assert.equal(await verifiedIdentity(auth,api,user),null);
value=token;auth.currentUser={...user,uid:'other'};assert.equal(await verifiedIdentity(auth,api,user),null);
auth.currentUser=user;const switchDuringRead={getIdTokenResult:async()=>{auth.currentUser={...user,uid:'other'};return token}};assert.equal(await verifiedIdentity(auth,switchDuringRead,user),null);
console.log('PASS: authenticated Google identity rejects invalid/expired tokens, wrong provider and owner, unverified identity and account switch during token verification.');
// Refresh a verified identity before expiry without forcing a sync lock; fail closed on expiry when refresh fails.
const realSet=globalThis.setTimeout,realClear=globalThis.clearTimeout;let seq=0,timers=new Map(),observer,listenerError;
globalThis.setTimeout=(fn,delay)=>{timers.set(++seq,{fn,delay});return seq};
globalThis.clearTimeout=id=>timers.delete(id);
try{
 auth.currentUser=user;
 let forceFail=false,forced=0,readToken={...token,expirationTime:new Date(Date.now()+3600000).toISOString()};
 const authSDK={getAuth:()=>auth,browserSessionPersistence:{},setPersistence:async()=>{},GoogleAuthProvider:class{setCustomParameters(){}},onIdTokenChanged:(_auth,cb,e)=>{observer=cb;listenerError=e;return()=>{}},getIdTokenResult:async(_u,force)=>{if(force){forced++;if(forceFail)throw Error('Offline');readToken={...token,expirationTime:new Date(Date.now()+3600000).toISOString()}}return readToken}};
 const appSDK={getApps:()=>[],initializeApp:(opts,name)=>({options:opts,name})};
 const adapter=await prepareAccount(async()=>[appSDK,authSDK]);
 const identities=[],errors=[];const off=adapter.watch(i=>identities.push(i?.uid??null),e=>errors.push(e.message));
 const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
 observer(user);await settle();assert.deepEqual(identities,[user.uid]);
 const fire=()=>{const [id,t]=[...timers][0];timers.delete(id);t.fn();return t.delay};
 assert(fire()>3000000);await settle();assert.equal(forced,1);assert.deepEqual(identities,[user.uid,user.uid]);
 forceFail=true;fire();await settle();assert.equal(forced,2);assert.equal(identities.at(-1),user.uid);
 fire();await settle();assert.equal(identities.at(-1),null);assert.match(errors.at(-1),/expired/);
 off();assert.equal(timers.size,0);
}finally{globalThis.setTimeout=realSet;globalThis.clearTimeout=realClear}
console.log('PASS: proactive token renewal preserves same-account session, failed renewal fails closed at expiry.');
