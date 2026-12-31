'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function run(file,action,detail=0,{focused=true,modal=false,leave=false,profileTab='mood',page='profile'}={}){
 const source=fs.readFileSync(file,'utf8'),start=source.indexOf("document.addEventListener('click',e=>{"),end=source.indexOf("\nwindow.addEventListener('beforeunload'",start);assert(start>=0&&end>start);
 let handler,focusCount=0;const route={page},old={isConnected:true,dataset:{act:action}},next={dataset:{act:action},disabled:false,focus(opts){assert.equal(opts.preventScroll,true);focusCount++;document.activeElement=this}},other={dataset:{act:'new-journal'},focus(){throw Error('wrong focus')}};
 const document={activeElement:focused?old:other,addEventListener(name,fn){assert.equal(name,'click');handler=fn}};
 const ctx={route,profileTab,document,$:s=>s==='#modal'?{open:modal}:{querySelectorAll:()=>[other,next]},act(a){assert.equal(a,action);old.isConnected=false;document.activeElement=other;if(leave)route.page='journal'},tab(){throw Error('unexpected tab change')}};
 vm.runInNewContext(source.slice(start,end),ctx);handler({detail,target:{closest:()=>old}});return focusCount;
}
const old=process.argv[2],now='assets/app.js';
for(const a of ['month:1','month:-1','calendar-today','day:2026-12-31']){
 assert.equal(run(old,a),0,a);assert.equal(run(now,a),1,a);assert.equal(run(now,a,1),0,a);assert.equal(run(now,a,0,{focused:false}),0,a);assert.equal(run(now,a,0,{modal:true}),0,a);assert.equal(run(now,a,0,{leave:true}),0,a);assert.equal(run(now,a,0,{profileTab:'insights'}),0,a);assert.equal(run(now,a,0,{page:'settings'}),0,a);
}
for(const a of ['profile-tab:personality','settings','journal-layout:list'])assert.equal(run(now,a),0,a);
console.log('PASS exact v31 Profile calendar keyboard focus lost; v32 restores same control on Profile Mood Tracking, with pointer, modal, route and unrelated actions unchanged.');
