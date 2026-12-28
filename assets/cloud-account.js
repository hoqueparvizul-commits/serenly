/* Optional Google account. Sensitive sync is a separately enabled, encrypted session. */
const CLOUD_GUEST='serenly.v1',CLOUD_SESSION='serenly.account.session';
let cloud={identity:null,adapter:null,loading:false,unwatch:null,epoch:0,provider:null,key:null,salt:null,meta:{revision:0,dirty:false},unsub:null,timer:0,generation:0,uploading:false,pending:null,conflict:null,status:'Local only',queued:false};
const cloudStore=uid=>CLOUD_GUEST+'.account.'+uid;
function cloudRead(uid){
 let raw=localStorage.getItem(uid?cloudStore(uid):CLOUD_GUEST);if(!raw)return {payload:base(),revision:0,dirty:false};
 if(!uid)return {payload:validate(JSON.parse(raw)),revision:0,dirty:false};
 const e=JSON.parse(raw);if(e.schema!==1||!Number.isSafeInteger(e.revision)||e.revision<0||typeof e.dirty!=='boolean')throw Error('Invalid account storage');
 return {payload:validate(e.payload),revision:e.revision,dirty:e.dirty};
}
function cloudWrite(uid,payload,revision,dirty){try{localStorage.setItem(cloudStore(uid),JSON.stringify({schema:1,revision,dirty,payload}));return true}catch{return false}}
function cloudLocalMatches(){try{if(!cloud.identity)return true;const r=cloudRead(cloud.identity.uid);return r.revision===cloud.meta.revision&&r.dirty===cloud.meta.dirty&&JSON.stringify(r.payload)===JSON.stringify(state)}catch{return false}}
function cloudLocalSave(next){
 const id=cloud.identity;if(!id)return null;
 if(cloud.storageBlocked){cloudStatus('Stored account data is unreadable. Export or recover it before saving.');return false}if(!cloudLocalMatches()){cloudStatus('This account was changed in another tab. Reopen the account before saving; no existing data was changed.');return false}if(!cloudWrite(id.uid,next,cloud.meta.revision,true)){cloudStatus('Could not save: device storage may be full.');return false}
 cloud.meta.dirty=true;cloud.generation++;return true;
}
function cloudSaved(){if(cloud.identity&&cloud.key)cloudSchedule()}
function cloudAnyContent(s){return JSON.stringify(s)!==JSON.stringify(base())}
function cloudSafe(){return !draft&&!quiz&&!recording&&!$('#modal')?.open}
function cloudRefresh(){if(typeof route!=='undefined'&&route.page==='account')render()}
function cloudStatus(s){cloud.status=s;cloudRefresh()}
function cloudLock(){
 clearTimeout(cloud.timer);cloud.timer=0;cloud.unsub?.();cloud.unsub=null;cloud.key=null;cloud.provider=null;cloud.salt=null;cloud.pending=null;cloud.conflict=null;cloud.uploading=false;cloud.generation++;cloud.epoch++;cloud.queued=false;
}
function cloudSetIdentity(identity){
 if((cloud.identity?.uid||null)===(identity?.uid||null)){cloud.identity=identity;cloudRefresh();return}
 cloudLock();cloud.identity=identity;cloud.storageBlocked=false;
 try{
  const rec=cloudRead(identity?.uid||null);state=rec.payload;cloud.meta={revision:rec.revision,dirty:rec.dirty};
  if(identity)sessionStorage.setItem(CLOUD_SESSION,'1');else sessionStorage.removeItem(CLOUD_SESSION);
  cloud.status=identity?'Signed in · encrypted sync off':'Local only';
 }catch{state=base();cloud.meta={revision:0,dirty:false};cloud.status='Stored account data could not be read. It has not been overwritten.';cloud.storageBlocked=true}
 // Prevent previous-account content or unfinished compositions from staying on screen.
 stopRecording(true);draft=null;quiz=null;journalQuery='';filter='';stack=[{page:'profile'},{page:'settings'}];route={page:'account'};if($('#modal')?.open)$('#modal').close();render();
}
async function cloudPrepare(){
 if(cloud.adapter||cloud.loading)return;cloud.loading=true;cloudStatus('Preparing secure Google sign-in…');
 try{
  const module=await import('./cloud-provider.mjs');cloud.adapter=await module.prepareAccount();
  cloud.unwatch=cloud.adapter.watch(cloudSetIdentity,()=>cloudStatus('Google sign-in could not be verified. Please sign in again.'));
  cloudStatus(cloud.identity?'Signed in · encrypted sync off':'Ready for Google sign-in');
 }catch{cloudStatus('Google sign-in is offline or unavailable. Your local journal still works.')}finally{cloud.loading=false;cloudRefresh()}
}
function cloudOpen(){goto('account');void cloudPrepare()}
function cloudLogin(){
 if(!cloud.adapter)return void cloudPrepare();
 cloud.adapter.signIn().catch(e=>cloudStatus(({ 'auth/popup-blocked':'Allow pop-ups and retry Google sign-in.','auth/popup-closed-by-user':'Sign-in cancelled.','auth/network-request-failed':'Check your connection and try again.'})[e?.code]||'Google sign-in could not complete. Try again.'));
}
function cloudLogout(){if(!cloud.adapter)return;
 confirm('Sign out of Google?','Your account journal remains on this device. Unsynced changes are kept here; the separate guest journal will reopen.',()=>{cloudLock();cloud.adapter.signOut().catch(()=>cloudStatus('Sign-out failed. Try again.'));return true})}
function cloudCopyGuest(){
 if(!cloud.identity||cloud.key||cloud.storageBlocked)return;
 let rec;try{rec=cloudRead(null)}catch{return toast('Guest journal could not be read.')}
 if(!cloudAnyContent(rec.payload))return toast('There is no guest data to copy.');
 confirm('Copy this device’s guest journal?','This replaces the local signed-in account copy. The original guest journal stays on this device. Cloud sync remains off until you turn it on.',()=>{if(!save(rec.payload))return false;toast('Guest journal copied locally');return true});
}
function cloudAccountView(){
 const id=cloud.identity,account=id?'<div class="cloudidentity"><span class="cloudavatar">'+esc((id.name||id.email||'G')[0].toUpperCase())+'</span><div><h3>'+esc(id.name||'Google account')+'</h3><small>'+esc(id.email||'Verified Google account')+'</small></div></div>':'<div class="cloudidentity"><span class="cloudavatar">G</span><div><h3>Your personal space</h3><small>Use Google to access your separate account.</small></div></div>';
 const status='<p class="cloudstatus" role="status">'+esc(cloud.status)+'</p>';
 if(!id)return '<section class="card cloudcard"><div class="cloudornament"><img src="assets/icon.svg" alt="" width="58" height="58"></div><h1>Welcome to Serenly</h1><p>Continue as a guest or connect your Google account. Your journal stays on this device until you enable encrypted sync.</p>'+account+status+'<button data-act="cloud-login" aria-label="Sign in with Google" class="googlebranded" '+(cloud.loading?'disabled':'')+'><img src="assets/google-signin.png" width="180" height="40" alt=""></button>'+button('Continue locally','back','btn secondary')+'</section>';
 let actions=cloud.conflict?'<div class="cloudwarning"><h3>Two journal versions</h3><p>Another device changed your cloud journal. Neither version has been replaced. Export a backup first, then choose.</p>'+button('Use cloud version','cloud-use-remote','btn secondary')+button('Keep this device’s version','cloud-use-local','btn secondary')+'</div>':'';
 let controls=cloud.key?button('Pause encrypted sync','cloud-pause','btn secondary')+button('Sync now','cloud-retry','btn secondary'):button('Enable / unlock encrypted sync','cloud-unlock','btn');
 return '<section class="card cloudcard">'+account+status+'<h2>Private cross-device sync</h2><p>Your notes, moods and attachments are encrypted on this device before upload. Enter your own passphrase on each device. If you lose it, Google cannot recover your encrypted journal.</p>'+controls+actions+(!cloud.key?button('Copy guest journal to this account','cloud-copy','btn secondary'):'')+button('Delete encrypted cloud copy','cloud-delete','btn secondary cloud-danger')+button('Sign out / switch account','cloud-logout','btn secondary')+'<small>Local browser data is not an encrypted vault. Free cloud sync is limited to approximately 5.8 MB encrypted snapshot; large data remains here and is never silently omitted.</small></section>';
}
async function cloudGetProvider(){if(!cloud.identity||!cloud.adapter)throw Error('Sign in first');return cloud.provider||await cloud.adapter.transport(cloud.identity.uid)}
function cloudUnlock(){
 if(!cloud.identity||cloud.storageBlocked)return toast('Sign in first, or export your existing data before continuing.');
 dialog('Enable encrypted sync','<p>Enable encrypted real-time sync for this Google account. Your full journal will be encrypted before upload. Use a private passphrase (at least 10 characters) and keep it somewhere safe. Every new device needs this passphrase.</p><label>Passphrase<input class="input" type="password" id="cloud-pass" autocomplete="new-password" maxlength="200"></label><label>Repeat passphrase<input class="input" type="password" id="cloud-pass2" autocomplete="new-password" maxlength="200"></label><button class="btn" id="cloud-enable">Enable encrypted sync</button>');
 $('#cloud-enable').onclick=async()=>{
  const pass=$('#cloud-pass').value,repeat=$('#cloud-pass2').value;if(pass.length<10||pass!==repeat)return toast('Enter matching passphrases (10 or more characters).');
  const id=cloud.identity,epoch=cloud.epoch,submit=$('#cloud-enable'),version=dialogVersion;let activated=false;const sameAccount=()=>epoch===cloud.epoch&&cloud.identity?.uid===id.uid;const current=()=>sameAccount()&&dialogVersion===version&&$('#modal').open&&submit.isConnected;submit.disabled=true;submit.textContent='Unlocking…';
  try{
   const provider=await cloudGetProvider();if(!current())return;const m=await provider.getManifest();
   if(!current())return;
   if(m&&!validSyncManifest(m))throw Error('Invalid cloud format');
   const salt=m?.salt||b64(crypto.getRandomValues(new Uint8Array(16))),key=await backupKey(pass,unb64(salt,16));
   let remote=null;if(m)remote=await openCloud(m,await provider.read(m),key,id.uid);
   if(!current())return;
   activated=true;cloud.provider=provider;cloud.key=key;cloud.salt=salt;$('#modal').close();
   if(m){if((cloud.meta.dirty||cloudAnyContent(state)&&cloud.meta.revision===0)&&cloud.meta.revision!==m.revision&&JSON.stringify(state)!==JSON.stringify(remote)){cloud.conflict={manifest:m,payload:remote};cloudStatus('Conflict · choose a version');}
    else if(cloud.meta.dirty&&cloud.meta.revision===m.revision){cloudStatus('Sync unlocked · changes pending');cloudSchedule()}
    else{if(!cloudApply(remote,m.revision)){cloudLock();return}cloudStatus('Encrypted sync active')}
   }else{if(!cloudLocalMatches()||!cloudWrite(id.uid,state,0,true))throw Error('Local storage changed or is full');cloud.meta.revision=0;cloud.meta.dirty=true;cloudStatus('Encrypted sync active · uploading');cloudSchedule()}
   if(!cloud.key)return;
   cloud.unsub=provider.watch(m=>{void cloudReceive(m,epoch)},()=>{if(epoch===cloud.epoch)cloudStatus('Connection interrupted · local changes are kept')});
  }catch{if(current()||(activated&&sameAccount())){cloudLock();cloudStatus('Could not unlock cloud journal. Check the passphrase or connection; local data is unchanged.');if(submit.isConnected){submit.disabled=false;submit.textContent='Enable encrypted sync'}}}
 };
}
function cloudApply(payload,revision){
 if(!cloud.identity||!cloudLocalMatches()||!cloudWrite(cloud.identity.uid,payload,revision,false)){cloudStatus('Device storage changed or is full. Cloud version was not applied.');return false}
 state=payload;cloud.meta={revision,dirty:false};cloud.generation++;
 if(cloudSafe()){const y=window.scrollY||0;render();window.scrollTo(0,y)}return true;
}
async function cloudReceive(m,epoch){
 if(epoch!==cloud.epoch||!cloud.key||!cloud.identity)return;
 if(!m){if(cloud.meta.revision>0){cloudLock();cloudStatus('Cloud copy was removed. Local data is preserved. Enable sync again to recreate it.')}return}
 if(!validSyncManifest(m)||m.revision<=cloud.meta.revision)return;
 if(m.salt!==cloud.salt){cloudLock();cloudStatus('Cloud key changed. Unlock again with the current passphrase.');return}
 if(cloud.uploading||!cloudSafe()){cloud.pending=m;return}
 const id=cloud.identity.uid;
 try{const payload=await openCloud(m,await cloud.provider.read(m),cloud.key,id);
  if(epoch!==cloud.epoch||!cloud.key||cloud.identity?.uid!==id||m.revision<=cloud.meta.revision)return;
  if(cloud.uploading||!cloudSafe()){cloud.pending=m;return}
  if(cloud.meta.dirty&&JSON.stringify(state)!==JSON.stringify(payload)){cloud.conflict={manifest:m,payload};cloudStatus('Conflict · choose a version');return}
  if(cloudApply(payload,m.revision))cloudStatus('Encrypted sync active · current')
 }catch{if(epoch===cloud.epoch)cloudStatus('Cloud update could not be verified. Local data is unchanged.')}
}
function cloudSchedule(){if(!cloud.key||cloud.conflict||cloud.uploading)return;clearTimeout(cloud.timer);cloud.timer=setTimeout(()=>void cloudUpload(),900)}
async function cloudUpload(){
 if(!cloud.identity||!cloud.key||!cloud.provider||!cloud.meta.dirty||cloud.conflict||cloud.uploading)return;
 const id=cloud.identity.uid,epoch=cloud.epoch,gen=cloud.generation,revision=cloud.meta.revision,local=copy();cloud.uploading=true;cloudStatus('Encrypting and syncing…');
 try{
  const sealed=await sealCloud(local,cloud.key,id,revision+1,cloud.salt);
  if(epoch!==cloud.epoch||cloud.identity?.uid!==id)return;
  await cloud.provider.write(revision,sealed);
  if(epoch!==cloud.epoch||cloud.identity?.uid!==id)return;
  const dirty=gen!==cloud.generation;
  if(!cloudLocalMatches()){cloudLock();cloudStatus('Cloud snapshot saved, but another tab changed the local copy. Reopen the account to reconcile.');return}
  if(!cloudWrite(id,state,revision+1,dirty)){cloudStatus('Cloud saved, but device metadata could not be recorded. Reopen sync to reconcile.');cloudLock();return}
  cloud.meta={revision:revision+1,dirty};cloudStatus(dirty?'Changes pending':'Encrypted sync active · current');
 }catch(e){
  if(epoch!==cloud.epoch)return;
  if(e.message==='SYNC_CONFLICT'){try{const m=await cloud.provider.getManifest();if(epoch!==cloud.epoch||cloud.identity?.uid!==id)return;if(m)cloud.pending=m;else{cloudLock();cloudStatus('Cloud copy was removed. Local data is preserved. Unlock again.');return}}catch{};if(epoch!==cloud.epoch||cloud.identity?.uid!==id)return;cloudStatus('Another device changed the journal; checking versions.')}
  else cloudStatus(e.message?.includes('sync capacity')?e.message:'Could not sync. Local changes are saved; retry when connected.');
 }finally{
  if(epoch===cloud.epoch){cloud.uploading=false;
   if(cloud.pending){const m=cloud.pending;cloud.pending=null;void cloudReceive(m,epoch).finally(()=>{if(epoch===cloud.epoch&&cloud.meta.dirty&&!cloud.conflict&&!cloud.pending&&cloud.key)cloudSchedule()})}
   else if(gen!==cloud.generation&&!cloud.conflict&&cloud.key)cloudSchedule()
  }
 }
}
function cloudAfterRender(){if(cloud.pending&&cloud.key&&!cloud.uploading&&cloudSafe()&&!cloud.queued){cloud.queued=true;setTimeout(()=>{cloud.queued=false;if(cloud.pending&&cloudSafe()&&!cloud.uploading){const m=cloud.pending;cloud.pending=null;const epoch=cloud.epoch;void cloudReceive(m,epoch).finally(()=>{if(epoch===cloud.epoch&&cloud.meta.dirty&&!cloud.conflict&&!cloud.pending&&cloud.key)cloudSchedule()})}},0)}}
function cloudChoose(which){
 const c=cloud.conflict;if(!c||!cloud.key)return;confirm(which==='remote'?'Use the cloud journal?':'Replace the encrypted cloud journal?','This will replace one version. Export an encrypted backup first if you want to retain both.',()=>{
  if(which==='remote'){if(!cloudApply(c.payload,c.manifest.revision))return false;cloud.conflict=null;cloudStatus('Encrypted sync active · current')}
  else{if(!cloudLocalMatches()||!cloudWrite(cloud.identity.uid,state,c.manifest.revision,true))return false;cloud.meta={revision:c.manifest.revision,dirty:true};cloud.conflict=null;cloudSchedule()}return true
 })
}
function cloudDelete(){if(!cloud.identity)return;confirm('Delete encrypted cloud copy?','The encrypted cloud copy will be deleted; this device’s journal is kept. Other devices may retain their own local copy.',()=>{const id=cloud.identity.uid;let epoch=cloud.epoch;void(async()=>{try{const p=await cloudGetProvider(),m=await p.getManifest();if(epoch!==cloud.epoch||cloud.identity?.uid!==id)return;cloudLock();epoch=cloud.epoch;await p.purge(m?.revision||0);if(epoch!==cloud.epoch||cloud.identity?.uid!==id)return;if(!cloudLocalMatches()){cloudStatus('Cloud copy deleted. Another tab changed the local journal; reopen this account before saving.');return}if(!cloudWrite(id,state,0,true)){cloudStatus('Cloud copy deleted, but local metadata could not be saved. Export a backup and reopen the account.');return}cloud.meta={revision:0,dirty:true};cloudStatus('Cloud copy deleted · local only')}catch{if(epoch===cloud.epoch&&cloud.identity?.uid===id)cloudStatus('Could not delete cloud copy. Nothing was intentionally removed.')}})();return true})}
function cloudAct(k){switch(k){case'cloud-account':return cloudOpen();case'cloud-login':return cloudLogin();case'cloud-logout':return cloudLogout();case'cloud-copy':return cloudCopyGuest();case'cloud-unlock':return cloudUnlock();case'cloud-pause':cloudLock();return cloudStatus('Encrypted sync paused · local changes kept');case'cloud-retry':return void cloudUpload();case'cloud-use-remote':return cloudChoose('remote');case'cloud-use-local':return cloudChoose('local');case'cloud-delete':return cloudDelete();}}
function cloudResetLocal(){if(!cloud.identity)return false;const id=cloud.identity.uid,epoch=cloud.epoch;let raw;try{raw=localStorage.getItem(cloudStore(id))}catch{return toast('Device storage cannot be read. No data was changed.')}if(!cloud.storageBlocked&&!cloudLocalMatches())return toast('Another tab changed this journal. Reopen the account before resetting.');return confirm('Reset this device’s account journal?','This clears the local copy and pauses sync. Your encrypted cloud journal, if present, is not changed.',()=>{if(epoch!==cloud.epoch||cloud.identity?.uid!==id)return false;try{if(localStorage.getItem(cloudStore(id))!==raw){toast('Another tab changed this journal. Reopen the account before resetting.');return false}}catch{toast('Device storage cannot be read. No data was changed.');return false}const next=base();if(!cloudWrite(id,next,0,false)){toast('Could not reset local storage. No journal was changed.');return false}cloudLock();state=next;cloud.storageBlocked=false;cloud.meta={revision:0,dirty:false};cloudStatus('Local account reset; encrypted cloud copy unchanged');return true})}
function cloudBoot(){try{if(sessionStorage.getItem(CLOUD_SESSION))void cloudPrepare()}catch{};window.addEventListener('online',()=>{if(cloud.key&&cloud.meta.dirty&&!cloud.conflict)cloudSchedule()});$('#modal')?.addEventListener?.('close',cloudAfterRender)}
