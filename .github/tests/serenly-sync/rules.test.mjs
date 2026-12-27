import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import * as f from 'firebase/firestore';
import {makeTransport} from '../../../assets/cloud-provider.mjs';
const env=await initializeTestEnvironment({projectId:'demo-serenly-sync',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
const claim={email_verified:true,firebase:{sign_in_provider:'google.com'}};
const u='synthetic-user-one',other='synthetic-user-two';
const owner=env.authenticatedContext(u,claim).firestore(),device2=env.authenticatedContext(u,claim).firestore(),stranger=env.authenticatedContext(other,claim).firestore(),anon=env.unauthenticatedContext().firestore(),unverified=env.authenticatedContext(u,{...claim,email_verified:false}).firestore(),password=env.authenticatedContext(u,{...claim,firebase:{sign_in_provider:'password'}}).firestore();
const ref=(db,uid=u)=>f.doc(db,'serenlyUsers',uid);const part=(db,i=0,uid=u)=>f.doc(db,'serenlyUsers',uid,'chunks',String(i));
const m=(revision,parts=1)=>({schema:1,revision,salt:'AAAAAAAAAAAAAAAAAAAAAA==',iv:'AAAAAAAAAAAAAAAA',parts});
let p1=makeTransport(owner,f,()=>u,u),p2=makeTransport(device2,f,()=>u,u);
try{
 await env.clearFirestore();
 for(const db of [anon,stranger,unverified,password]){await assertFails(f.getDoc(ref(db)));await assertFails(f.setDoc(ref(db),m(1)));await assertFails(f.getDoc(part(db)))}
 await assertFails(f.setDoc(ref(owner),{...m(1),plaintext:'private journal'}));await assertFails(f.setDoc(ref(owner),m(2)));await assertFails(f.setDoc(part(owner),{revision:1,data:'AAAA'}));
 await p1.write(0,{manifest:m(1,2),chunks:['A'.repeat(650000),'AQIDBA==']});assert.deepEqual(await p2.getManifest(),m(1,2));assert.equal((await p2.read(m(1,2)))[0].length,650000);
 let received=new Promise((resolve,reject)=>{const off=p2.watch(v=>{if(v?.revision===2){off();resolve(v)}},reject)});
 await p1.write(1,{manifest:{...m(2),iv:'BBBBBBBBBBBBBBBB'},chunks:['BAUGBwg=']});assert.equal((await Promise.race([received,new Promise((_,r)=>setTimeout(()=>r(Error('Realtime timeout')),15000))])).revision,2);
 assert.deepEqual(await p2.read({...m(2),iv:'BBBBBBBBBBBBBBBB'}),['BAUGBwg=']);assert.equal((await f.getDoc(part(owner,1))).exists(),false);
 await assert.rejects(p2.write(1,{manifest:m(2),chunks:['AAAA']}),/SYNC_CONFLICT/);
 await assertFails(f.setDoc(part(owner),{revision:2,data:'BBBB'}));await assertFails(f.setDoc(ref(owner),{...m(3),salt:'BBBBBBBBBBBBBBBBBBBBBB=='}));
 await assertFails(f.setDoc(ref(owner),m(4)));await assertFails(f.getDocs(f.collection(owner,'serenlyUsers')));await assertFails(f.getDocs(f.collection(owner,'serenlyUsers',u,'chunks')));
 await assertFails(f.setDoc(ref(stranger),m(3)));await assertFails(f.setDoc(part(stranger),{revision:3,data:'AAAA'}));
 await assertFails(f.runTransaction(owner,async tx=>{tx.set(ref(owner),m(3));tx.set(part(owner),{revision:3,data:'A'.repeat(650001)})}));
 await assertFails(f.runTransaction(owner,async tx=>{tx.set(ref(owner),m(3));tx.set(part(owner,12),{revision:3,data:'AAAA'})}));
 await p2.purge(2);assert.equal(await p1.getManifest(),null);assert.equal((await f.getDoc(part(owner))).exists(),false);
 // Actual 12-part transaction exercises the maximum planned per-snapshot size.
 await p1.write(0,{manifest:m(1,12),chunks:Array(12).fill('A'.repeat(650000))});assert.equal((await p2.read(m(1,12))).length,12);await p2.purge(1);
 console.log('PASS: synthetic verified Google owner, two-device actual server listener, transaction conflict, maximum chunk snapshot, deletion, no list, unauthenticated/cross-account/unverified/provider/invalid schema rejection.');
}finally{await env.cleanup()}
