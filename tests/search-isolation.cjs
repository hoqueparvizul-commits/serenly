'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function fixture(path){
 const s=fs.readFileSync(path,'utf8'),a=s.indexOf('function cloudSetIdentity('),b=s.indexOf('async function cloudPrepare(',a);assert(a>=0&&b>a);
 const stores={guest:{payload:{name:'guest fixture',entries:[]},revision:0,dirty:false},a:{payload:{name:'A fixture',entries:[]},revision:3,dirty:true},b:{payload:{name:'B fixture',entries:[]},revision:4,dirty:false}};
 const writes=[],calls=[];const c={cloud:{identity:null},state:stores.guest.payload,base:()=>({}),journalQuery:'',draft:null,quiz:null,stack:[],route:{page:'journal'},CLOUD_SESSION:'session',sessionStorage:{setItem:()=>{},removeItem:()=>{}},cloudRead:uid=>stores[uid||'guest'],cloudLock:()=>calls.push('lock'),cloudRefresh:()=>calls.push('refresh'),stopRecording:()=>{},render:()=>calls.push('render'),$:()=>({open:false})};
 vm.createContext(c);vm.runInContext(s.slice(a,b),c);return {c,stores,calls,writes,switch:uid=>c.cloudSetIdentity(uid?{uid}:null)};
}
const before=fixture(process.argv[2]),after=fixture('assets/cloud-account.js');
before.c.journalQuery='synthetic private guest search';before.switch('a');assert.equal(before.c.journalQuery,'synthetic private guest search','exact v21 query persistence reproduced');
const {c,stores}=after,prior=JSON.stringify(stores);c.journalQuery='synthetic guest search';after.switch('a');assert.equal(c.journalQuery,'');assert.equal(c.state.name,'A fixture');
c.journalQuery='synthetic A search';after.switch('a');assert.equal(c.journalQuery,'synthetic A search');after.switch('b');assert.equal(c.journalQuery,'');assert.equal(c.state.name,'B fixture');
c.journalQuery='synthetic B search';after.switch(null);assert.equal(c.journalQuery,'');assert.equal(c.state.name,'guest fixture');assert.equal(JSON.stringify(stores),prior);
console.log('PASS pinned v21 cross-account search leak; guest→A→B→guest clears ephemeral query only, same UID preserves, payloads unchanged.');
