// Client-side encrypted sync format. Key and passphrase are never persisted.
const SYNC_FORMAT='serenly-sync-v1',SYNC_PROJECT='serenly-wellness',SYNC_PART=650000,SYNC_COUNT=12;
const syncAAD=(uid,revision,salt)=>new TextEncoder().encode(JSON.stringify([SYNC_FORMAT,SYNC_PROJECT,uid,revision,salt]));
function validSyncManifest(m){return !!m&&Object.keys(m).sort().join(',')==='iv,parts,revision,salt,schema'&&m.schema===1&&Number.isSafeInteger(m.revision)&&m.revision>0&&Number.isInteger(m.parts)&&m.parts>=1&&m.parts<=SYNC_COUNT&&typeof m.salt==='string'&&m.salt.length===24&&typeof m.iv==='string'&&m.iv.length===16}
async function sealCloud(payload,key,uid,revision,salt){
 const plain=new TextEncoder().encode(JSON.stringify(validate(payload))),iv=crypto.getRandomValues(new Uint8Array(12)),data=b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:syncAAD(uid,revision,salt)},key,plain));
 if(data.length>SYNC_PART*SYNC_COUNT)throw Error('Your encrypted journal exceeds the sync capacity. Your full journal remains on this device; export an encrypted backup.');
 const chunks=data.match(new RegExp('.{1,'+SYNC_PART+'}','g'));return {manifest:{schema:1,revision,salt,iv:b64(iv),parts:chunks.length},chunks};
}
async function openCloud(m,chunks,key,uid){
 if(!validSyncManifest(m)||!Array.isArray(chunks)||chunks.length!==m.parts||chunks.some((s,i)=>typeof s!=='string'||!s.length||s.length>SYNC_PART||(i<m.parts-1&&s.length!==SYNC_PART)))throw Error('Invalid encrypted snapshot');
 const iv=unb64(m.iv,12),salt=unb64(m.salt,16);if(iv.length!==12||salt.length!==16)throw Error('Invalid encryption header');
 const cipher=unb64(chunks.join(''),5850000),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:syncAAD(uid,m.revision,m.salt)},key,cipher);
 return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain)));
}
