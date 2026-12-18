// Daybloom account keys are independent of Sites' own sign-in.
// The public site never accepts a caller-selected records owner.
const packText=s=>new TextEncoder().encode(s)
const unpack64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const pkAlgo={name:'ECDSA',namedCurve:'P-256'}
const handleOK=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_]{2,27}$/.test(s)
async function allowed(db,scope,limit,span){
 const now=Date.now(),bucket=await fingerprint(scope+'|'+Math.floor(now/span))
 const result=await db.prepare('INSERT INTO bloom_limits(bucket,count,until_ms) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<?').bind(bucket,now+span,limit).run()
 if(Math.random()<.03)await db.prepare('DELETE FROM bloom_limits WHERE bucket IN (SELECT bucket FROM bloom_limits WHERE until_ms<? LIMIT 200)').bind(now).run()
 return !!result.meta.changes
}
async function profileAPI(req,env,path){
 const db=env.DB
 if(path==='/api/profile/send')return issueMail(req,env)
 if(req.method!=='POST'||!['/api/profile/available','/api/profile/register','/api/profile/reset','/api/profile/confirm','/api/profile/salt','/api/profile/unlock'].includes(path))return fail('Invalid request',400)
 const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||'shared'
 let input
 try{input=await req.json()}catch{return fail('Invalid request')}
 if(path.endsWith('/confirm'))return verifyReset(env,input)
 if(!input||!handleOK(input.handle)||JSON.stringify(input).length>3000)return fail('Use 3–28 letters, numbers or underscores. Start with a letter or number.')
 const {handle,salt,proof,sealed,pub}=input
 const registering=path.endsWith('/register')
 if(!await allowed(db,'access:'+ip,120,60000))return fail('Please wait a minute and try again.',429)
 if(path.endsWith('/available')||registering){
  const taken=(await db.prepare('SELECT handle FROM bloom_profiles WHERE handle=? UNION ALL SELECT label FROM circle_people WHERE label=? LIMIT 1').bind(handle,handle).all()).results.length>0
  if(path.endsWith('/available'))return json({available:!taken})
  if(taken)return fail('That username is taken. Please choose another.',409)
 }
 if(path.endsWith('/salt')){
 const row=(await db.prepare('SELECT salt FROM bloom_profiles WHERE handle=?').bind(handle).all()).results[0]
 return json({salt:row?.salt||crypto.randomUUID()})
 }
 if(typeof proof!=='string'||!/^[a-f0-9]{64}$/.test(proof))return fail('Invalid request')
 const verifier=await fingerprint('daybloom-key-v1:'+proof)
 if(registering||path.endsWith('/reset')){
 if(!await allowed(db,'reg:'+ip,20,600000))return fail('Too many registrations. Please try again later.',429)
 if(![salt,sealed,pub].every(s=>typeof s==='string')||!/^[a-f0-9-]{36}$/.test(salt)||sealed.length>600||pub.length>160)return fail('Invalid account data')
 try{
 if(unpack64(sealed).length<120)throw Error()
 await crypto.subtle.importKey('raw',unpack64(pub),pkAlgo,false,['verify'])
 }catch{return fail('Invalid account key. Please retry.')}
 if(!registering){
  if(typeof input.grant!=='string')return invalidCode()
  const changed=await db.prepare("DELETE FROM email_codes WHERE id=? AND purpose='change' AND expires>? RETURNING subject").bind(await fingerprint(input.grant),Date.now()).all()
  const uid=changed.results[0]?.subject
  if(!uid)return invalidCode()
  const ok=await db.prepare('UPDATE bloom_profiles SET salt=?,verifier=?,sealed=?,pub=? WHERE uid=? AND handle=?').bind(salt,verifier,sealed,pub,uid,handle).run()
  if(!ok.meta.changes)return invalidCode()
  await db.prepare('UPDATE devices SET expires=0 WHERE account=?').bind(uid).run()
  await db.prepare('DELETE FROM web_devices WHERE owner=?').bind(await fingerprint('bloom:'+uid)).run()
  return startDevice(req,db,uid)
 }
 const uid=crypto.randomUUID()
 let email=null,pending=null
 if(mailReady(env)){
  email=await consumeMail(env,input.check,'signup',handle)
  if(!email)return invalidCode()
 }else{
  pending=normalizeEmail(input.check?.email)
  if(!validSignupEmail(pending))return fail('Enter a valid email address.')
 }
 const ok=await db.prepare('INSERT OR IGNORE INTO bloom_profiles(handle,uid,salt,verifier,sealed,pub,created,email,pending_email) VALUES(?,?,?,?,?,?,?,?,?)').bind(handle,uid,salt,verifier,sealed,pub,Date.now(),email,pending).run()
 if(!ok.meta.changes)return fail('That username is taken. Please choose another.',409)
 return startDevice(req,db,uid)
 }
 if(!await allowed(db,'unlock:'+handle,15,300000))return fail('Try signing in again in five minutes.',429)
 const row=(await db.prepare('SELECT uid,sealed,mfa,email FROM bloom_profiles WHERE handle=? AND verifier=?').bind(handle,verifier).all()).results[0]
 if(!row)return fail('Check your username and password.',401)
 if(row.mfa){
 if(!input.check){
 const sent=await issueMail(req,env,row.uid,row.email)
 if(!sent.ok)return sent
 return json({challenge:(await sent.json()).id})
 }
 if(!await consumeMail(env,input.check,'login',row.uid))return invalidCode()
 }
 return startDevice(req,db,row.uid,{sealed:row.sealed})
}
async function profileOwner(req,db,u){
 const id=req.headers.get('X-Bloom-ID'),stamp=req.headers.get('X-Bloom-Time'),nonce=req.headers.get('X-Bloom-Nonce'),signature=req.headers.get('X-Bloom-Signature')
 if(!id||!signature||signature.length>100||!/^\d{13}$/.test(stamp)||Math.abs(Date.now()-Number(stamp))>120000||![id,nonce].every(s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)))return null
 const row=(await db.prepare('SELECT pub FROM bloom_profiles WHERE uid=?').bind(id).all()).results[0]
 if(!row)return null
 const device=req.headers.get('X-Device')
 if(device){
 const valid=await db.prepare('SELECT label FROM devices WHERE account=? AND token=? AND expires>?').bind(id,await fingerprint(device),Date.now()).all()
 if(!valid.results.length)return null
 }else if((await db.prepare('SELECT label FROM devices WHERE account=? LIMIT 1').bind(id).all()).results.length)return null
 const body=req.method==='POST'?(u.pathname.startsWith('/api/files/')?req.headers.get('X-File-Hash'):await req.clone().text()):''
 const msg=JSON.stringify(['Daybloom v1',id,stamp,nonce,req.method,u.pathname,body])
 try{
 const pubkey=await crypto.subtle.importKey('raw',unpack64(row.pub),pkAlgo,false,['verify'])
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pubkey,unpack64(signature),packText(msg)))return null
 }catch{return null}
 if(req.method==='POST'&&(u.pathname!=='/api/room'||JSON.parse(body)?.op!=='poll')){
 const token='nonce:'+id+':'+nonce
 let ok=await db.prepare('INSERT OR IGNORE INTO bloom_limits(bucket,count,until_ms) VALUES(?,1,?)').bind(token,Date.now()+260000).run()
 if(!ok.meta.changes)return null
 if(Math.random()<.02)await db.prepare('DELETE FROM bloom_limits WHERE bucket IN (SELECT bucket FROM bloom_limits WHERE until_ms<? LIMIT 200)').bind(Date.now()).run()
 }
 return 'bloom:'+id
}
