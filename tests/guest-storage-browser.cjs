const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),mimes={'.png':'image/png','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===root)f=path.join(root,'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',mimes[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({headless:true});
 const url='http://127.0.0.1:'+server.address().port;
 for(const width of [390,820,1366]){
  const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'}),A=await c.newPage(),B=await c.newPage();
  const errors=[];A.on('pageerror',e=>errors.push(e.message));B.on('pageerror',e=>errors.push(e.message));
  await Promise.all([A.goto(url),B.goto(url)]);await Promise.all([A.getByRole('heading',{name:'Daily Plan'}).waitFor(),B.getByRole('heading',{name:'Daily Plan'}).waitFor()]);
  async function draft(p,text){await p.locator('[data-tab=journal]').click();await p.locator('[data-act=new-journal]').click();await p.locator('[data-act=journal-mood]').click();await p.locator('[data-act="choose-mood:3"]').click();await p.locator('[data-act=journal-tags]').click();await p.getByRole('button',{name:'Continue',exact:true}).click();await p.locator('#entry-text').fill(text);}
  await draft(B,'Synthetic stale draft B');await draft(A,'Synthetic first entry A');
  await A.locator('[data-act=save-entry]').click();await A.getByText('Synthetic first entry A',{exact:true}).waitFor();
  const original=await A.evaluate(()=>localStorage.getItem('serenly.v1'));
  await B.locator('[data-act=save-entry]').click();await B.locator('#toast.show').waitFor();assert.match(await B.locator('#toast').innerText(),/Another tab changed/);
  assert.equal(await B.locator('#entry-text').inputValue(),'Synthetic stale draft B');assert.equal(await B.evaluate(()=>localStorage.getItem('serenly.v1')),original);
  assert.equal(await B.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await B.reload();await B.getByRole('heading',{name:'Daily Plan'}).waitFor();await draft(B,'Synthetic second entry B');await B.locator('[data-act=save-entry]').click();
  await B.getByText('Synthetic second entry B',{exact:true}).waitFor();assert.equal(await B.evaluate(()=>JSON.parse(localStorage.getItem('serenly.v1')).entries.length),2);
  assert.deepEqual(errors,[]);await c.close();console.log('PASS '+width+'px guest stale tab: original data and draft preserved, refreshed valid save succeeds.');
 }
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
