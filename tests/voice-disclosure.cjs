const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const old=fs.readFileSync(process.argv[2],'utf8'),now=fs.readFileSync('assets/app.js','utf8');
function render(s){const a=s.indexOf('function journalPrompt('),b=s.indexOf('\nfunction journalMood(',a);const c={recordingRequest:null,recording:null,draft:{date:'2026-12-31',prompt:0,audio:''},dateStr:s=>s,prompts:['Synthetic prompt'],esc:s=>s,icon:s=>s,button:s=>s};vm.runInNewContext(s.slice(a,b),c);return c.journalPrompt()}
let a=render(old),b=render(now);
assert.match(a,/Voice stays on this device/);assert.match(b,/Recordings stay in this browser unless encrypted sync is enabled/);assert.equal(a.replace('Voice stays on this device.','Recordings stay in this browser unless encrypted sync is enabled.'),b);
assert.equal(old.replace('Voice stays on this device.','Recordings stay in this browser unless encrypted sync is enabled.'),now);
console.log('PASS actual voice prompt warns accurately about optional encrypted sync; other markup unchanged.');
