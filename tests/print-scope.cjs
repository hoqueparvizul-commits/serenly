'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
function invoke(file){
 const s=fs.readFileSync(file,'utf8'),i=s.indexOf('function printJournal(){');assert(i>=0);
 let d;const c={confirm:(title,body,fn)=>{d={title,body,fn}}};
 vm.runInNewContext(s.slice(i)+'\nprintJournal();',c);return {title:d.title,body:d.body,callback:d.fn.toString()};
}
const old=invoke(process.argv[2]),current=invoke('assets/daybook.js');
assert(!/photos|recordings|backup/i.test(old.body));
assert.equal(current.title,old.title);
assert.match(current.body,/dates, moods, tags and reflection text/);
assert.match(current.body,/Photos and voice recordings are not included/);
assert.match(current.body,/not a complete backup/);
assert.match(current.body,/trusted printer or local Save as PDF/);
assert.equal(current.callback,old.callback);
console.log('PASS exact v19 print scope disclosure omitted; v20 explicit text-only scope and privacy guidance; print implementation unchanged.');
