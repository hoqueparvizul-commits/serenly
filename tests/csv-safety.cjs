'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
function get(file){const s=fs.readFileSync(file,'utf8'),i=s.indexOf('function csvCell('),j=s.indexOf('function csvData(',i);assert(i>=0&&j>i);return vm.runInNewContext(s.slice(i,j)+'\ncsvCell')}
const old=get(process.argv[2]),now=get('assets/daybook.js');
for(const s of ['  =1+1','\n=1+1','＝1+1',' +1','\u00a0@A1','－1','＠test']){assert.equal(old(s),'"'+s+'"');assert.equal(now(s),'"\''+s+'"')}
for(const s of ['=1+1','+1','-1','@A1','\ttext','\rtext'])assert.equal(now(s),old(s));
assert.equal(now('Ordinary reflection'),'"Ordinary reflection"');assert.equal(now(' A "quote", with comma\nand newline'),'" A ""quote"", with comma\nand newline"');
console.log('PASS exact v15 CSV formula-prefix gap reproduced; padding, linefeed, fullwidth prefixes escaped on export only, ordinary text and prior protection preserved.');
