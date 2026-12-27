// Regression for reference-inspired UI. Synthetic accounts only; no user data or remote auth.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),mimes={'.png':'image/png','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const synthetic=`export async function prepareAccount(){return {watch(fn){queueMicrotask(()=>fn(null));return()=>{}},signIn(){return Promise.resolve()},signOut(){return Promise.resolve()},async transport(){throw Error('Unused in route-only test')}}};`;
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===root)f=path.join(root,'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',mimes[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch();fs.mkdirSync('draft-screenshots',{recursive:true});
 for(const width of [390,820,1366]){
  const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/assets/cloud-provider.mjs',r=>r.fulfill({contentType:'text/javascript',body:synthetic}));
  await p.goto('http://127.0.0.1:'+server.address().port);await p.getByRole('heading',{name:'Daily Plan'}).waitFor();
  const noOverflow=async label=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px document overflow: '+label);
  const snap=async label=>{await noOverflow(label);await p.screenshot({path:'draft-screenshots/reference-'+width+'-'+label+'.png',animations:'disabled'})};
  const tab=t=>p.locator('[data-tab="'+t+'"]').click();
  assert.equal(await p.locator('#main[data-page=home] .shelf .testcard').count(),25);await snap('home');
  await tab('tests');assert.equal(await p.locator('.shelf').count(),4);assert.equal(await p.locator('.shelf .testcard').count(),25);
  const growth=p.locator('.shelf[aria-label="Personal Growth reflections"]');assert(await growth.count());
  const sizes=await growth.evaluate(el=>({scrollWidth:el.scrollWidth,width:el.clientWidth,snap:getComputedStyle(el).scrollSnapType,overflow:getComputedStyle(el).overflowX,behavior:getComputedStyle(el).scrollBehavior}));assert(sizes.scrollWidth>sizes.width);assert.match(sizes.snap,/x mandatory/);assert.equal(sizes.overflow,'auto');assert.equal(sizes.behavior,'auto');
  // Genuine horizontal wheel input, not just CSS existence.
  await growth.scrollIntoViewIfNeeded();await growth.hover();await p.mouse.wheel(Math.ceil(sizes.width*.9),0);
  await p.waitForFunction(()=>document.querySelector('.shelf[aria-label="Personal Growth reflections"]').scrollLeft>10);
  await noOverflow('shelf wheel');await snap('tests-scrolled');
  const last=growth.locator('.testcard').last();await growth.evaluate(el=>el.scrollTo({left:el.scrollWidth,behavior:'instant'}));
  await last.scrollIntoViewIfNeeded();const viewportBox=await growth.boundingBox(),cardBox=await last.boundingBox();assert(cardBox.x>=viewportBox.x-2&&cardBox.x+cardBox.width<=viewportBox.x+viewportBox.width+2,'last card must fit inside scroller');
  const desc=await last.locator('.sub').textContent();assert(desc.length>20);assert(!desc.includes('Explore your everyday experience'));assert.match(await last.locator('.testscore').textContent(),/4 prompts/);
  const title=await last.locator('h3').textContent();await last.click();await p.getByRole('heading',{name:title,exact:true}).waitFor();await noOverflow('detail after scroll');
  await p.locator('[data-act=back]').click();
  const search=p.locator('#test-search');await search.fill('resilience');assert.equal(await p.locator('.shelf .testcard').count(),1);await p.getByRole('heading',{name:'Resilience & coping'}).waitFor();await search.fill('no-such-reflection');await p.getByText('No matching reflections.').waitFor();await search.fill('');assert.equal(await p.locator('.shelf .testcard').count(),25);await snap('tests-search-reset');
  await tab('journal');await p.getByRole('heading',{name:'Add Your First Reflection'}).waitFor();await snap('journal');
  await tab('profile');await p.getByRole('heading',{name:'Your private space'}).waitFor();
  const settings=p.getByRole('button',{name:'Settings',exact:true});const pos=await settings.boundingBox(),top=await p.locator('#top').boundingBox();assert(pos.x-top.x<35,'settings must be on left');
  assert.equal(await p.locator('.avatar').count(),0);await p.getByRole('heading',{name:'Entries Calendar'}).waitFor();await snap('profile');
  await p.getByText('Connect Google account',{exact:true}).click();await p.getByText('Ready for Google sign-in',{exact:true}).waitFor();await snap('account');
  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS '+width+'px: real shelf scroll, no overflow, detail access, unique metadata, search, journal, profile, Google route, reduced motion');
 }
 }finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
