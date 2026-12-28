'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const line=(s,n)=>{const a=s.split('\n').find(v=>v.startsWith('function '+n+'('));assert(a,n);return a};
function fixture(app,db){
 const progress=line(fs.readFileSync(app,'utf8'),'progress'),daybook=fs.readFileSync(db,'utf8');
 const dates=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27'];
 const state={habits:[{id:'h',name:'Reading',start:dates[0],target:3}],habitMarks:Object.fromEntries(dates.slice(0,5).map(x=>[x,['h']])),entries:[{date:dates[5],mood:3,tags:{activity:['constructor','__proto__','Reading']}},{date:dates[6],mood:2,tags:{activity:['constructor','__proto__','Reading']}}]};
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;');const day=z=>z.getFullYear()+'-'+String(z.getMonth()+1).padStart(2,'0')+'-'+String(z.getDate()).padStart(2,'0');
 class FixedDate extends Date{constructor(...args){super(...(args.length?args:['2026-12-27T12:00:00']))}}
 const c={state,esc,day,today:()=>dates[6],Date:FixedDate,statsPeriod:30,button:()=>'',moodMark:()=>'',moods:['Terrible','Bad','Fine','Good','Great'].map(name=>({name,color:'#123456'})),dateStr:x=>x};
 vm.createContext(c);vm.runInContext([progress,...['weekDays','habitCount','goalStreak','lastDaily','mean','goalsView','statsView'].map(n=>line(daybook,n))].join('\n'),c);
 return {state,goal:()=>c.goalsView(),stats:()=>c.statsView(),progress:(v,n)=>c.progress(v,n)};
}
const before=fixture(process.argv[2],process.argv[3]),after=fixture('assets/app.js','assets/daybook.js'),snapshot=JSON.stringify(after.state);
assert.match(before.goal(),/aria-valuenow="5" aria-valuemin="0" aria-valuemax="3"/);
assert.match(after.goal(),/aria-valuenow="3" aria-valuemin="0" aria-valuemax="3"/);
assert.match(after.goal(),/5\/3 days/);assert.match(after.goal(),/width:100%/);
for(const [v,n] of [[0,3],[1,3],[3,3],[4,7]])assert.equal(after.progress(v,n),before.progress(v,n));
assert.doesNotMatch(before.stats(),/<h3>__proto__<\/h3><small>2 entries/);
assert.doesNotMatch(before.stats(),/<h3>constructor<\/h3><small>2 entries/);
for(const name of ['__proto__','constructor','Reading'])assert.match(after.stats(),new RegExp('<h3>'+name+'</h3><small>2 entries'));
assert.equal(JSON.stringify(after.state),snapshot);
console.log('PASS over-target goal keeps actual count with valid accessible progress; inherited property activity labels counted correctly; records unchanged.');
