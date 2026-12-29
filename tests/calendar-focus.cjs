'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function run(file,action,detail=0,{focused=true,modal=false,leave=false}={}){
 const source=fs.readFileSync(file,'utf8'),start=source.indexOf("document.addEventListener('click',e=>{"),end=source.indexOf("\nwindow.addEventListener('beforeunload'",start);assert(start>=0&&end>start);
 let handler,focusCount=0,actions=[];const route={page:'journal'},old={isConnected:true,dataset:{act:action}},next={dataset:{act:action},disabled:false,focus(opts){assert.equal(opts.preventScroll,true);focusCount++;document.activeElement=this}},other={dataset:{act:'new-journal'},focus(){throw Error('wrong focus')}};
 const document={activeElement:focused?old:other,addEventListener(name,fn){assert.equal(name,'click');handler=fn}};
 const ctx={route,document,$:s=>s==='#modal'?{open:modal}:{querySelectorAll:()=>[other,next]},act(a){actions.push(a);old.isConnected=false;document.activeElement=other;if(leave)route.page='profile'},tab(){throw Error('unexpected tab change')}};
 vm.runInNewContext(source.slice(start,end),ctx);handler({detail,target:{closest:()=>old}});assert.deepEqual(actions,[action]);return focusCount;
}
const old=process.argv[2],now='assets/app.js';for(const a of ['month:1','month:-1','calendar-today','day:2026-12-29','journal-layout:list','journal-layout:calendar']){assert.equal(run(old,a),0,a);assert.equal(run(now,a),1,a);assert.equal(run(now,a,1),0,a);assert.equal(run(now,a,0,{focused:false}),0,a);assert.equal(run(now,a,0,{modal:true}),0,a);assert.equal(run(now,a,0,{leave:true}),0,a)}
assert.equal(run(now,'new-journal'),0);console.log('PASS exact v28 calendar redraw loses keyboard focus; matching calendar/list controls restored only on keyboard/assistive activation. Pointer, modal, unrelated action and route changes unchanged.');
