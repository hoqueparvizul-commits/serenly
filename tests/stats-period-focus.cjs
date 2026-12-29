'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function run(file,{focused=true,modal=false,leave=false}={}){
  const source=fs.readFileSync(file,'utf8'),start=source.indexOf("if(p==='stats')$('#stats-period').onchange="),end=source.indexOf(';;if(typeof cloudAfterRender',start);assert(start>=0&&end>start);
  const old={value:'90'},other={},route={page:'stats'},document={activeElement:focused?old:other};let current=old,count=0,rendered=0;
  const next={value:'90',focus(opts){assert.equal(opts.preventScroll,true);count++;document.activeElement=this}};
  const ctx={p:'stats',route,document,statsPeriod:30,$:s=>s==='#modal'?{open:modal}:current,render(){rendered++;current=next;document.activeElement=other;if(leave)route.page='profile'}};
  vm.runInNewContext(source.slice(start,end),ctx);old.onchange({target:old});assert.equal(ctx.statsPeriod,90);assert.equal(rendered,1);return count;
}
assert.equal(run(process.argv[2]),0);assert.equal(run('assets/app.js'),1);assert.equal(run('assets/app.js',{focused:false}),0);assert.equal(run('assets/app.js',{modal:true}),0);assert.equal(run('assets/app.js',{leave:true}),0);
console.log('PASS v29 statistics period selector loses focus on redraw; v30 restores a previously focused selector only on the same unobstructed route.');
