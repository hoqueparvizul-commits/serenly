const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),mimes={'.png':'image/png','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===root)f=path.join(root,'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',mimes[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
browser=await chromium.launch({headless:true});
const url='http://127.0.0.1:'+server.address().port;
for(const width of [390,820,1366]){
 const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{const real=window.createImageBitmap.bind(window);window.pendingPhoto=null;window.createImageBitmap=async(...args)=>{await new Promise(resolve=>window.pendingPhoto=resolve);return real(...args)}});
 await p.goto(url);await p.getByRole('heading',{name:'Daily Plan'}).waitFor();
 await p.locator('[data-tab=journal]').click();await p.locator('[data-act=new-journal]').click();await p.locator('[data-act=journal-mood]').click();await p.locator('[data-act="choose-mood:3"]').click();await p.locator('[data-act=journal-tags]').click();await p.getByRole('button',{name:'Continue',exact:true}).click();
 await p.getByText('Compressed in your browser. Included in encrypted sync if enabled.',{exact:true}).waitFor();
 await p.locator('.privacy').filter({hasText:'If you enable encrypted sync, saved entries and supported attachments can also sync to your Google account.'}).waitFor();
 await p.locator('#entry-text').fill('Synthetic attachment reflection');
 // Known original generated tiny valid PNG, not a user photo.
 const pixel=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=2;c.height=2;const x=c.getContext('2d');x.fillStyle='#777';x.fillRect(0,0,2,2);return c.toDataURL('image/png').split(',')[1]});
 await p.locator('#photo-input').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(pixel,'base64')});
 await p.getByRole('status').filter({hasText:'Preparing photos'}).waitFor();
 assert(await p.locator('[data-act=save-entry]').isDisabled());assert(await p.locator('#photo-input').isDisabled());assert.equal(await p.locator('#entry-text').inputValue(),'Synthetic attachment reflection');
 assert.equal(await p.evaluate(()=>localStorage.getItem('serenly.v1')),null);
 await p.waitForFunction(()=>typeof window.pendingPhoto==='function');await p.evaluate(()=>window.pendingPhoto());
 await p.locator('.photo-wrap img').waitFor();await p.waitForFunction(()=>!document.querySelector('[data-act=save-entry]').disabled);
 assert.equal(await p.locator('#entry-text').inputValue(),'Synthetic attachment reflection');await p.locator('[data-act=save-entry]').click();
 await p.getByText('Synthetic attachment reflection',{exact:true}).waitFor();
 const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('serenly.v1')));assert.equal(st.entries.length,1);assert.equal(st.entries[0].photos.length,1);assert.match(st.entries[0].photos[0],/^data:image\/jpeg;base64,/);
 assert.deepEqual(errors,[]);await c.close();console.log('PASS '+width+'px deferred real photo attachment, disabled premature save, text and photo retained.');
}
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
