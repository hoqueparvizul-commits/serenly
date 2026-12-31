'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
function render(file,selectedDay,month){
 const s=fs.readFileSync(file,'utf8'),a=s.indexOf('function calendarView()'),b=s.indexOf('\nconst settingIcons=',a);assert(a>=0&&b>a);
 const c={month:new Date(month+'T12:00:00'),state:{entries:[],important:[]},selectedDay,today:()=> '2026-12-31',day:d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),dateStr:d=>d,moods:[{name:'Fine',color:'blue'}],moodMark:()=>'',button:()=>'',entryCard:()=>'',esc:s=>s};
 vm.createContext(c);vm.runInContext(s.slice(a,b),c);return c.calendarView();
}
const prev=process.argv[2],now='assets/app.js';
assert.ok(!render(prev,'2026-12-01','2026-12-01').includes('aria-pressed='));
for(const [selected,month] of [['2026-12-01','2026-12-01'],['2026-12-31','2026-12-01'],['2027-01-01','2027-01-01']]){
 const h=render(now,selected,month),buttons=[...h.matchAll(/<button[^>]*data-act="day:([^"]+)"[^>]*>/g)];assert.equal(buttons.length,31);
 assert.equal(buttons.filter(b=>b[0].includes('aria-pressed="true"')).length,1);
 for(const b of buttons){assert.equal(b[0].includes('aria-pressed="true"'),b[1]===selected);assert.equal(b[0].includes('aria-current="date"'),b[1]==='2026-12-31');}
}
console.log('PASS v30 lacked accessible selected/today states; v31 exposes each correctly across year transition.');
