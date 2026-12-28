'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function apply(file,text,template,found=true){
 const s=fs.readFileSync(file,'utf8'),a=s.indexOf("case'apply-template':"),b=s.indexOf("case'add-template':",a);assert(a>=0&&b>a);
 const draft={text},calls=[];const c={draft,templateList:()=>found?[{id:'sample',text:template}]:[],render:()=>calls.push('render'),toast:m=>calls.push(m)};
 vm.runInNewContext("function apply(x){switch('apply-template'){"+s.slice(a,b)+"}};apply('sample');",c);return {text:draft.text,calls};
}
const old=process.argv[2],now='assets/daybook.js',message='Not enough room to add the full template. Your reflection is unchanged.',long='x'.repeat(19995),body='A complete template';
let a=apply(old,long,body);assert.equal(a.text.length,20000);assert.notEqual(a.text,long);assert(!a.text.endsWith(body));assert.deepEqual(a.calls,['render']);
for(const [text,template] of [[long,body],['x'.repeat(19999),'😀'],['x'.repeat(20000),'A'],['x'.repeat(19997),'😀']]){let x=apply(now,text,template);assert.equal(x.text,text);assert.deepEqual(x.calls,[message]);}
for(const [text,template,result] of [['','A','A'],['Prior','Complete','Prior\n\nComplete'],['x'.repeat(19997),'A','x'.repeat(19997)+'\n\nA']]){let x=apply(now,text,template);assert.equal(x.text,result);assert.deepEqual(x.calls,['render']);}
assert.deepEqual(apply(now,'Prior','unused',false),{text:'Prior',calls:['render']});
console.log('PASS exact v20 partial template truncation reproduced; all-or-nothing insertion protects existing draft, exact boundary and normal insertion unchanged.');
