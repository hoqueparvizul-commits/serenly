// Actual localhost app and canvas encoding; synthetic accounts and moods only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),oldDaybook=execFileSync('git',['show','f97ec1f647cd0651c038c704fa56f5f761cfce3f:assets/daybook.js'],{encoding:'utf8'}),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===root)f=path.join(root,'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))});
async function check(browser,origin,width,baseline=false){
 const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',acceptDownloads:true}),p=await ctx.newPage(),errs=[],downloads=[];p.on('pageerror',e=>errs.push(e.message));p.on('download',d=>downloads.push(d.suggestedFilename()));
 try{
 if(baseline)await p.route('**/assets/daybook.js',r=>r.fulfill({contentType:'text/javascript',body:oldDaybook}));
 await p.goto(origin);await p.getByRole('heading',{name:'Daily Plan'}).waitFor();
 await p.evaluate(()=>{cloudSetIdentity({uid:'syntheticA',name:'Synthetic A',email:'synthetic@example.invalid'});window.__encodes=[];const original=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(callback,...args){return original.call(this,blob=>window.__encodes.push(()=>callback(blob)),...args)};});
 const seed=()=>p.evaluate(()=>{state={...base(),entries:[{id:'synthetic',date:'2026-03-01',mood:2,text:'',tags:{feelings:[],activity:[],place:[],people:[]},photos:[],audio:''}]};pixelYear=2026;goto('pixels')});
 const start=async()=>{await p.getByRole('button',{name:'Save year chart as PNG'}).click();await p.getByRole('heading',{name:'Export year chart?'}).waitFor();await p.locator('#confirm').click();assert.equal(await p.locator('#modal').evaluate(e=>e.open),false)};
 const ready=n=>p.waitForFunction(n=>window.__encodes.length===n,n);
 const deliver=async(i,expect)=>{const event=expect?p.waitForEvent('download'):null;await p.evaluate(i=>window.__encodes[i](),i);if(event)await event;else await p.waitForTimeout(150)};
 await seed();await start();await ready(1);await p.evaluate(()=>{cloudSetIdentity({uid:'syntheticB',name:'Synthetic B',email:'synthetic@example.invalid'});pixelYear=2027});await deliver(0,baseline);
 if(baseline){assert.deepEqual(downloads,['serenly-year-2027.png']);console.log('REPRODUCED exact v13 cross-account wrong-year PNG');return}
 assert.deepEqual(downloads,[]);assert.equal(await p.evaluate(()=>state.entries.length),0);
 await seed();await start();await ready(2);await p.getByRole('button',{name:'Next year'}).click();await deliver(1,true);assert.deepEqual(downloads,['serenly-year-2026.png']);
 await seed();await start();await ready(3);await start();await ready(4);await deliver(3,true);await deliver(2,false);assert.deepEqual(downloads,['serenly-year-2026.png','serenly-year-2026.png']);
 await p.getByRole('button',{name:'Save year chart as PNG'}).click();await p.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await p.locator('#modal').evaluate(e=>e.open),false);assert.equal(await p.evaluate(()=>window.__encodes.length),4);
 assert.deepEqual(errs,[]);console.log('PASS '+width+'px captured year, different account and superseded export suppressed, normal PNG, cancellation');
 }finally{await ctx.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{browser=await chromium.launch();const origin='http://127.0.0.1:'+server.address().port;await check(browser,origin,390,true);for(const w of [390,820,1366])await check(browser,origin,w)}finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
