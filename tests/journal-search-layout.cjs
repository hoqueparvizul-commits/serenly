'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function controls(file){const s=fs.readFileSync(file,'utf8'),a=s.indexOf('function daybookControl('),b=s.indexOf('function entryPhotos(',a);assert(a>=0&&b>a);const c={journalLayout:'list',journalQuery:'Study',state:{entries:[{id:'a',date:'2026-01-01',text:'Study',mood:2,tags:{}},{id:'b',date:'2026-01-02',text:'Rest',mood:2,tags:{}}]},esc:s=>String(s),moods:[{},{},{name:'Neutral'}],entryCard:e=>e.id,calendarView:()=>'<h2>Entries Calendar</h2>'};vm.createContext(c);vm.runInContext(s.slice(a,b),c);return c;}
const old=controls(process.argv[2]),now=controls('assets/daybook.js'),before=JSON.stringify(now.state);
for(const c of [old,now]){assert.match(c.daybookControl(),/id="journal-search"/);assert.equal(c.daybookRows(),'a');c.journalLayout='calendar';assert.match(c.daybookRows(),/Entries Calendar/);assert.equal(c.journalQuery,'Study');}
assert.match(old.daybookControl(),/id="journal-search"/);assert.doesNotMatch(now.daybookControl(),/id="journal-search"/);assert.match(now.daybookControl(),/journal-layout:calendar/);
now.journalLayout='list';assert.match(now.daybookControl(),/value="Study"/);assert.equal(now.daybookRows(),'a');assert.equal(JSON.stringify(now.state),before);
console.log('PASS v17 calendar exposed ineffective journal search; v18 shows it only in List and preserves query/data.');
