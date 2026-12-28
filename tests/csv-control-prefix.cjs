'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
function get(file){const s=fs.readFileSync(file,'utf8'),i=s.indexOf('function csvCell('),j=s.indexOf('function csvData(',i);assert(i>=0&&j>i);return vm.runInNewContext(s.slice(i,j)+'\ncsvCell')}
const old=get(process.argv[2]),now=get('assets/daybook.js');
for(const s of ['  \ttext','  \rtext',' \ntext','\u00a0\ttext','\u3000\rtext']){assert.equal(old(s),'"'+s+'"');assert.equal(now(s),'"\''+s+'"')}
for(const s of ['=1+1',' +1','-1','@A1','\ttext','\rtext','\ntext','＝1+1','  －1','  ＠test'])assert.equal(now(s),old(s));
for(const s of ['Ordinary reflection','  A normal reflection','A "quote", with comma\nand newline'])assert.equal(now(s),old(s));
console.log('PASS exact v18 control-prefix gap after whitespace reproduced, fixed on export only; all prior formula/text escaping unchanged.');
