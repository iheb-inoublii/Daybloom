const pushEncode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const pushDecode=s=>unpack64(s.replaceAll('-','+').replaceAll('_','/'))
function publicVapid(jwk){return pushEncode([4,...pushDecode(jwk.x),...pushDecode(jwk.y)])}
function validPush(endpoint){
 if(typeof endpoint!=='string'||endpoint.length>2048)return false
 try{
 const u=new URL(endpoint)
 return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(u.hostname)&&u.pathname.length>5
 }catch{return false}
}
// RFC 8291, one aes128gcm record. Each device receives a fresh ECDH key and salt.
async function voicePayload(device,notice){
 const join=(...parts)=>new Uint8Array(parts.flatMap(b=>Array.from(new Uint8Array(b))))
 const alg={name:'ECDH',namedCurve:'P-256'}
 const pair=await crypto.subtle.generateKey(alg,true,['deriveBits'])
 const sender=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)),recipient=pushDecode(device.publicKey)
 const peer=await crypto.subtle.importKey('raw',recipient,alg,false,[])
 const shared=await crypto.subtle.deriveBits({name:'ECDH',public:peer},pair.privateKey,256)
 const derive=async(raw,salt,info,length)=>crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveBits']),length)
 const ikm=await derive(shared,pushDecode(device.authKey),join(packText('WebPush: info\0'),recipient,sender),256)
 const salt=crypto.getRandomValues(new Uint8Array(16))
 const key=await derive(ikm,salt,packText('Content-Encoding: aes128gcm\0'),128)
 const iv=await derive(ikm,salt,packText('Content-Encoding: nonce\0'),96)
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']),join(packText(JSON.stringify(notice)),[2]))
 return join(salt,[0,0,16,0,65],sender,ciphertext)
}
async function voicePush(env,owner,origin,notice){
 if(!env.VAPID_JWK)return
 const list=(await env.DB.prepare('SELECT c.endpoint,c.publicKey,c.authKey FROM voice_devices c JOIN web_devices w ON w.endpoint=c.endpoint AND w.owner=c.owner WHERE c.owner=? AND w.expires>? LIMIT 6').bind(owner,Date.now()).all()).results
 await Promise.allSettled(list.map(async d=>sendWebPush(env,d.endpoint,origin,await voicePayload(d,notice),notice.type==='missed'?'86400':'35')))
}
async function pushChat(env,ctx,req,owners,thread,ticket){
 if(!env?.VAPID_JWK||!owners.length)return
 const origin=new URL(req.url).origin
 const work=(async()=>{
  const devices=(await env.DB.prepare('SELECT c.endpoint,c.publicKey,c.authKey FROM message_devices c JOIN web_devices w ON w.endpoint=c.endpoint AND w.owner=c.owner WHERE c.owner IN ('+owners.map(()=>'?').join(',')+') AND w.expires>? LIMIT 42').bind(...owners,Date.now()).all()).results
  const notice={type:'chat',thread,ticket}
  await Promise.allSettled(devices.map(async d=>sendWebPush(env,d.endpoint,origin,await voicePayload(d,notice),'900')))
 })().catch(()=>{})
 if(ctx?.waitUntil)ctx.waitUntil(work)
 else await work
}
async function declineVoice(req,db){
 const b=await req.json().catch(()=>null)
 if(!/^[A-Z2-9]{10}$/.test(b?.code)||typeof b.reject!=='string'||b.reject.length!==36)return fail('Unavailable',400)
 const declined=await db.prepare("DELETE FROM study_rooms WHERE code=? AND expires>? AND json_extract(body,'$.ring')=1 AND json_extract(body,'$.reject')=? RETURNING json_extract(body,'$.direct') AS thread").bind(b.code,Date.now(),b.reject).all()
 if(declined.results[0])await callStatus(db,b.code,declined.results[0].thread,'declined')
 return json({ok:true})
}
async function sendWebPush(env,endpoint,origin,payload=null,ttl='35'){
 if(!validPush(endpoint))return false
 const jwk=JSON.parse(env.VAPID_JWK)
 const key=await crypto.subtle.importKey('jwk',jwk,pkAlgo,false,['sign'])
 const enc=x=>pushEncode(packText(JSON.stringify(x)))
 const jwt=enc({typ:'JWT',alg:'ES256'})+'.'+enc({aud:new URL(endpoint).origin,sub:origin+'/',exp:Math.floor(Date.now()/1000)+3600})
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,packText(jwt))
 const auth='vapid t='+jwt+'.'+pushEncode(sig)+', k='+publicVapid(jwk)
 const res=await fetch(endpoint,{method:'POST',headers:{TTL:payload?ttl:'900',Urgency:'high',Authorization:auth,...payload?{'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream'}:{}},redirect:'error',body:payload||new Uint8Array(0),signal:AbortSignal.timeout(8000)})
 if([404,410].includes(res.status))await env.DB.prepare('DELETE FROM web_devices WHERE endpoint=?').bind(endpoint).run()
 return res.ok||[404,410].includes(res.status)
}
function alertQuery(db,owner,r){
 const due=r.kind==='memoPassage'&&r.alert!==false?r.next:r.kind==='reviewAlarm'&&!r.off?r.next:r.kind==='timer'?r.end:r.kind==='reminder'&&!r.done&&!r.example?r.alertAt:0
 if(Number.isSafeInteger(due)&&due>Date.now())return db.prepare('INSERT OR REPLACE INTO web_alerts VALUES(?,?,?)').bind(owner,r.id,due)
 return db.prepare('DELETE FROM web_alerts WHERE owner=? AND item=?').bind(owner,r.id)
}
async function pushAction(req,env,owner,b){
 const db=env.DB,now=Date.now(),sql=(q,...args)=>db.prepare(q).bind(...args)
 const endpoint=b.endpoint||'',device=await fingerprint(req.headers.get('X-Device')||'')
 if(b.op==='pushOff'){
 await sql('DELETE FROM web_devices WHERE endpoint=? AND owner=?',endpoint,owner).run()
 return json({ok:true})
 }
 if(!env.VAPID_JWK)return fail('Push service not configured.')
 if(b.op==='pushInfo'){
 const linked=(await sql('SELECT expires FROM web_devices WHERE endpoint=? AND owner=? AND expires>?',endpoint,owner,now).all()).results[0]
 if(linked&&b.renew===true&&linked.expires-now<21*86400000)await sql('UPDATE web_devices SET expires=? WHERE owner=? AND endpoint=? AND device=?',now+30*86400000,owner,endpoint,device).run()
 const tick=(await sql('SELECT last_tick FROM web_wakeup WHERE id=?',1).all()).results[0]
 const calls=!!linked&&(await sql('SELECT endpoint FROM voice_devices WHERE endpoint=? AND owner=?',endpoint,owner).all()).results.length>0
 const messages=!!linked&&(await sql('SELECT endpoint FROM message_devices WHERE endpoint=? AND owner=?',endpoint,owner).all()).results.length>0
 return json({calls,messages,publicKey:publicVapid(JSON.parse(env.VAPID_JWK)),linked:!!linked,scheduler:!!env.CRON_SECRET,recent:!!tick&&now-tick.last_tick<180000})
 }
 if(!validPush(endpoint))return fail('Unsupported push provider. Try another browser.')
 if(!await allowed(db,'subscribe:'+owner,12,3600000))return fail('Please wait before trying again.')
 if(b.op==='pushOn'){
 if((b.calls||b.messages)&&(!/^[\w-]{87}$/.test(b.publicKey)||!/^[\w-]{22}$/.test(b.authKey)))return fail('Reconnect browser alerts.')
 await sql('DELETE FROM web_devices WHERE expires<=?',now).run()
 if((await sql('SELECT endpoint FROM web_devices WHERE owner=? AND endpoint<>? LIMIT 6',owner,endpoint).all()).results.length>=6)return fail('Six browsers are already connected.')
 await db.batch([sql('INSERT OR REPLACE INTO web_devices VALUES(?,?,?,?)',endpoint,owner,now+30*86400000,device),sql('DELETE FROM voice_devices WHERE endpoint=?',endpoint),sql('DELETE FROM message_devices WHERE endpoint=?',endpoint),...b.messages?[sql('INSERT INTO message_devices VALUES(?,?,?,?)',endpoint,owner,b.publicKey,b.authKey)]:[],...b.calls?[sql('INSERT INTO voice_devices VALUES(?,?,?,?)',endpoint,owner,b.publicKey,b.authKey)]:[]])
 return json({ok:true})
 }
 if(b.op==='pushTest'&&(await sql('SELECT owner FROM web_devices WHERE endpoint=? AND owner=? AND expires>?',endpoint,owner,now).all()).results.length){
 try{if(await sendWebPush(env,endpoint,new URL(req.url).origin)&&(await sql('SELECT owner FROM web_devices WHERE endpoint=?',endpoint).all()).results.length)return json({ok:true})}catch{}
 return fail('Push service did not accept the test. Reconnect this browser.')
 }
 return fail('Connect alerts on this browser first.')
}
async function wakeAlerts(req,env){
 if(!env.CRON_SECRET||req.headers.get('Authorization')!=='Bearer '+env.CRON_SECRET||!env.VAPID_JWK)return fail('Unavailable',403)
 const now=Date.now(),db=env.DB,sql=(q,...args)=>db.prepare(q).bind(...args)
 const claimed=await sql('INSERT INTO web_wakeup VALUES(1,?) ON CONFLICT(id) DO UPDATE SET last_tick=? WHERE last_tick<?',now,now,now-30000).run()
 if(!claimed.meta.changes)return json({ok:true})
 await sql('DELETE FROM web_alerts WHERE due<?',now-900000).run()
 const rows=(await sql('SELECT DISTINCT owner FROM web_alerts WHERE due<=? LIMIT 6',now).all()).results
 for(const {owner} of rows){
 const batch=(await sql('DELETE FROM web_alerts WHERE owner=? AND due<=? RETURNING item,due',owner,now).all()).results
 if(!batch.length)continue
 const targets=(await sql('SELECT endpoint FROM web_devices WHERE owner=? AND expires>? LIMIT 6',owner,now).all()).results
 const sent=await Promise.all(targets.map(x=>sendWebPush(env,x.endpoint,new URL(req.url).origin).catch(()=>false)))
 if(sent.length&&!sent.some(Boolean))for(const x of batch)await sql('INSERT OR IGNORE INTO web_alerts VALUES(?,?,?)',owner,x.item,x.due).run()
 else if(batch.some(x=>x.item==='reviewAlarm')){
 // Schedule the next group without overwriting a newer client schedule.
 await sql(`INSERT OR IGNORE INTO web_alerts(owner,item,due)
 SELECT ?, 'reviewAlarm', MIN(json_extract(body,'$.next')) FROM records
 WHERE owner=? AND json_extract(body,'$.kind') IN ('studyMemory','noteReview')
 AND json_type(body,'$.next')='integer' AND json_extract(body,'$.next')>?
 AND EXISTS(SELECT 1 FROM records WHERE owner=? AND id='reviewAlarm' AND json_extract(body,'$.off')=0)
 HAVING COUNT(*)>0`,owner,owner,now,owner).run()
 }
 }
 return json({ok:true})
}

