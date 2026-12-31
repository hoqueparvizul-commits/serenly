'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function run(file,action,detail=0,{focused=true,modal=false,leave=false,profileTab='mood',page='complete'}={}){
 const source=fs.readFileSync(file,'utf8'),start=source.indexOf("document.addEventListener('click',e=>{"),end=source.indexOf("\nwindow.addEventListener('beforeunload'",start);assert(start>=0&&end>start);
 let handler,focusCount=0;const route={page},old={isConnected:true,dataset:{act:action}},next={dataset:{act:action},disabled:false,focus(opts){assert.equal(opts.preventScroll,true);focusCount++;document.activeElement=this}},other={dataset:{act:'new-journal'},focus(){throw Error('wrong focus')}};
 const document={activeElement:focused?old:other,addEventListener(name,fn){assert.equal(name,'click');handler=fn}};
 const ctx={route,profileTab,document,$:s=>s==='#modal'?{open:modal}:{querySelectorAll:()=>[other,next]},act(a){assert.equal(a,action);old.isConnected=false;document.activeElement=other;if(leave)route.page='journal'},tab(){throw Error('unexpected tab change')}};
 vm.runInNewContext(source.slice(start,end),ctx);handler({detail,target:{closest:()=>old}});return focusCount;
}
const old=process.argv[2],now='assets/app.js';
for(const a of ['rate:1','rate:2','rate:3','rate:4','rate:5']){
 assert.equal(run(old,a),0,a);assert.equal(run(now,a),1,a);assert.equal(run(now,a,1),0,a);assert.equal(run(now,a,0,{focused:false}),0,a);assert.equal(run(now,a,0,{modal:true}),0,a);assert.equal(run(now,a,0,{leave:true}),0,a);assert.equal(run(now,a,0,{page:'settings'}),0,a);
}
for(const a of ['complete-continue:anxiety','settings','rate:6'])assert.equal(run(now,a),0,a);
function render(file,rating){const s=fs.readFileSync(file,'utf8'),a=s.indexOf('function lessonComplete('),b=s.indexOf('\nfunction journal(',a);assert(a>=0&&b>a);const ctx={readerRating:rating,fixed:()=>''};vm.runInNewContext(s.slice(a,b),ctx);return ctx.lessonComplete('anxiety',0)}
assert.doesNotMatch(render(old,3),/aria-pressed/);
for(const i of [0,1,2,3,4,5]){const html=render(now,i);assert.match(html,/role="group" aria-label="Lesson rating"/);assert.equal((html.match(/aria-pressed="true"/g)||[]).length,i?1:0);assert.equal((html.match(/aria-pressed="false"/g)||[]).length,i?4:5);if(i)assert.match(html,new RegExp('aria-label="Rate '+i+' stars" aria-pressed="true"'))}
console.log('PASS original lesson rating exposes no selected state or keyboard focus; candidate exposes exactly one selected rating and restores keyboard focus, without pointer, route or modal changes.');
