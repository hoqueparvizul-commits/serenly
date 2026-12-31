'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),mimes={'.png':'image/png','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===root)f=path.join(root,'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',mimes[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({headless:true});const url='http://127.0.0.1:'+server.address().port;
 for(const width of [390,820,1366]){
  const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   const requests=[],recorders=[],streams=[];
   Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:()=>new Promise((resolve,reject)=>requests.push({resolve,reject}))}});
   class SyntheticRecorder{
    constructor(stream,options){this.stream=stream;this.state='inactive';this.mimeType=options?.mimeType||'audio/webm';recorders.push(this)}
    static isTypeSupported(){return true}
    start(){this.state='recording'}
    stop(){this.state='inactive'}
    finish(){this.ondataavailable?.({data:new Blob([new Uint8Array([97])],{type:this.mimeType})});this.onstop?.()}
   }
   Object.defineProperty(window,'MediaRecorder',{configurable:true,value:SyntheticRecorder});
   window.recordingFixture={requests,recorders,streams,resolve(i){let stopped=false,stream={getTracks:()=>[{stop(){stopped=true}}],get stopped(){return stopped}};streams.push(stream);requests[i].resolve(stream)},reject(i){requests[i].reject(Error('synthetic denied'))},finish(i){recorders[i].finish()}};
  });
  await p.goto(url);await p.getByRole('heading',{name:'Daily Plan'}).waitFor();
  await p.locator('[data-tab=journal]').click();await p.locator('[data-act=new-journal]').click();
  await p.getByText('Recordings stay in this browser unless encrypted sync is enabled. A text transcript is not generated.',{exact:true}).waitFor();
  const recordingBtn=p.locator('[data-act=record]');
  await recordingBtn.click();await p.getByRole('status').filter({hasText:'Requesting microphone'}).waitFor();assert(await recordingBtn.isDisabled());
  await p.evaluate(()=>act('record'));assert.equal(await p.evaluate(()=>recordingFixture.requests.length),1);
  // Leave the old composer, open a different one, and only then resolve the earlier request.
  await p.locator('[data-act=back]').click();await p.locator('[data-act=new-journal]').click();
  await p.evaluate(()=>recordingFixture.resolve(0));await p.waitForFunction(()=>recordingFixture.streams[0].stopped===true);
  assert.equal(await p.evaluate(()=>recordingFixture.recorders.length),0);assert.equal(await recordingBtn.getAttribute('aria-label'),'Record voice');
  await recordingBtn.click();await p.getByRole('status').filter({hasText:'Requesting microphone'}).waitFor();await p.evaluate(()=>recordingFixture.resolve(1));await p.getByRole('button',{name:'Stop recording',exact:true}).waitFor();
  // Native stop completion is delayed; a new draft must not receive old audio.
  await recordingBtn.click();await p.getByRole('status').filter({hasText:'Preparing recording'}).waitFor();assert(await recordingBtn.isDisabled());
  await p.locator('[data-act=back]').click();await p.locator('[data-act=new-journal]').click();assert(await p.evaluate(()=>recordingFixture.streams[1].stopped));
  await recordingBtn.click();await p.getByRole('status').filter({hasText:'Requesting microphone'}).waitFor();await p.evaluate(()=>recordingFixture.resolve(2));await p.getByRole('button',{name:'Stop recording',exact:true}).waitFor();
  await p.evaluate(()=>recordingFixture.finish(0));assert.equal(await p.evaluate(()=>recordingFixture.streams[2].stopped),false);assert.equal(await p.evaluate(()=>draft.audio),'');assert.equal(await recordingBtn.getAttribute('aria-label'),'Stop recording');
  // Normal stop uses the real browser FileReader with a synthetic byte only.
  await recordingBtn.click();await p.getByRole('status').filter({hasText:'Preparing recording'}).waitFor();await p.evaluate(()=>recordingFixture.finish(1));await p.getByRole('heading',{name:'How do you feel right now?'}).waitFor();
  assert(await p.evaluate(()=>recordingFixture.streams[2].stopped));assert.equal(await p.evaluate(()=>draft.audio),'data:audio/webm;codecs=opus;base64,YQ==');
  await p.locator('[data-act="choose-mood:3"]').click();await p.locator('[data-act=journal-tags]').click();await p.getByRole('button',{name:'Continue',exact:true}).click();await p.locator('#entry-text').fill('Synthetic voice reflection');
  await p.locator('[data-act=save-entry]').click();await p.getByText('Synthetic voice reflection',{exact:true}).waitFor();
  const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('serenly.v1')));assert.equal(st.entries.length,1);assert.equal(st.entries[0].audio,'data:audio/webm;codecs=opus;base64,YQ==');
  assert.deepEqual(errors,[]);await c.close();console.log('PASS '+width+'px synthetic delayed microphone permission, canceled prior composer, stale stop isolated, native FileReader normal save. No actual microphone.');
 }
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
