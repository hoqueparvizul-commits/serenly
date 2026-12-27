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
