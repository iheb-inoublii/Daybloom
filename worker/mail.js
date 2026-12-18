const mailKey=env=>env.BREVO_API_KEY||env.RESEND_API_KEY
const mailReady=env=>!!(mailKey(env)&&env.DAYBLOOM_FROM)
const normalizeEmail=s=>typeof s==='string'?s.trim().toLowerCase():''
const validSignupEmail=email=>email.length<=254&&/^[a-z0-9._%+~-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email)&&!email.includes('..')&&!email.startsWith('.')&&!email.includes('.@')&&email.split('@')[1].split('.').every(s=>s.length>0&&s.length<=63&&!s.startsWith('-')&&!s.endsWith('-'))
async function issueMail(req,env,profileId='',loginEmail=''){
 const db=env.DB
 const sql=(q,...args)=>db.prepare(q).bind(...args)
 if(req.method!=='POST'||!mailReady(env))return fail('Email delivery is not configured yet.',503)
 const b=loginEmail?{purpose:'login',email:loginEmail}:await req.json().catch(()=>null)
 if(!b||JSON.stringify(b).length>1200)return fail('Invalid request')
 const {purpose}=b,email=normalizeEmail(b.email),handle=b.handle
 if(!loginEmail&&(!['signup','reset','attach'].includes(purpose)||(purpose==='attach')!==!!profileId))return fail('Invalid verification request')
 if(!validSignupEmail(email))return fail('Enter a valid email address.')
 if(purpose==='signup'&&!handleOK(handle))return fail('Choose a valid username.')
 const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||'shared'
 if(!await allowed(db,'mailIp:'+ip,18,900000)||!await allowed(db,'mailAddr:'+email,4,900000))return fail('Please wait 15 minutes before requesting another code.',429)
 const existing=(await sql('SELECT uid FROM bloom_profiles WHERE email=?',email).all()).results[0]
 const id=crypto.randomUUID()
 const subject=purpose==='reset'?existing?.uid:purpose==='signup'?handle:profileId
 if(purpose==='reset'&&!existing)return json({id})
 if(!loginEmail&&purpose!=='reset'&&existing)return fail('This address is already in use. Try signing in.',409)
 if(purpose==='attach'&&!(await sql('SELECT uid FROM bloom_profiles WHERE uid=? AND email IS NULL',profileId).all()).results.length)return fail('This account already has an email.')
 if(purpose==='signup'&&(await sql('SELECT uid FROM bloom_profiles WHERE handle=?',handle).all()).results.length)return fail('That username is taken.',409)
 const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
 const digest=await fingerprint(mailKey(env)+'|'+id+'|'+code)
 const now=Date.now()
 await db.batch([sql('DELETE FROM email_codes WHERE expires<=? OR (purpose=? AND address=?)',now,purpose,email),
 sql('INSERT INTO email_codes VALUES(?,?,?,?,?,?,5)',id,purpose,email,subject,digest,now+600000)])
 const action=loginEmail?'sign in':purpose==='reset'?'reset your password':purpose==='attach'?'add a recovery email':'verify your email'
 let res
 const brevo=!!env.BREVO_API_KEY
 const title=purpose==='reset'?'Reset your Daybloom password':loginEmail?'Your Daybloom login code':'Verify your Daybloom email'
 const text='Use this code to '+action+' in Daybloom:\n\n'+code+'\n\nIt expires in 10 minutes. Never share this code with anyone. If you did not request this, ignore this email.'
 const payload=brevo?{sender:{name:'Daybloom',email:env.DAYBLOOM_FROM},to:[{email}],subject:title,textContent:text}:{from:env.DAYBLOOM_FROM,to:[email],subject:title,text}
 try{res=await fetch(brevo?'https://api.brevo.com/v3/smtp/email':'https://api.resend.com/emails',{method:'POST',headers:{...(brevo?{'api-key':mailKey(env)}:{Authorization:'Bearer '+mailKey(env)}),'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)})}catch{}
 if(!res?.ok){await sql('DELETE FROM email_codes WHERE id=?',id).run();return fail('Email delivery failed. Please try again later.',503)}
 return json({id})
}
async function consumeMail(env,b,purpose,subject){
 if(!mailReady(env)||!b||typeof b.id!=='string'||typeof b.code!=='string'||!/^\d{8}$/.test(b.code))return null
 const db=env.DB,now=Date.now(),digest=await fingerprint(mailKey(env)+'|'+b.id+'|'+b.code)
 const result=await db.prepare('DELETE FROM email_codes WHERE id=? AND purpose=? AND subject=? AND digest=? AND expires>? AND tries>0 RETURNING address').bind(b.id,purpose,subject,digest,now).all()
 if(!result.results.length){await db.prepare('UPDATE email_codes SET tries=tries-1 WHERE id=? AND tries>0').bind(b.id).run();return null}
 return result.results[0].address
}
const invalidCode=()=>fail('Invalid or expired code. Check the latest email or request a new code.')
async function verifyReset(env,input){
 if(typeof input?.id!=='string')return invalidCode()
 const db=env.DB
 const who=(await db.prepare("SELECT p.uid,p.handle FROM bloom_profiles p JOIN email_codes c ON c.subject=p.uid AND c.address=p.email WHERE c.id=? AND c.purpose='reset'").bind(input.id).all()).results[0]
 if(!who||!await consumeMail(env,input,'reset',who.uid))return invalidCode()
 const grant=crypto.randomUUID(),id=await fingerprint(grant)
 await db.batch([db.prepare("DELETE FROM email_codes WHERE purpose='change' AND subject=?").bind(who.uid),db.prepare("INSERT INTO email_codes VALUES(?,'change','',?,'',?,1)").bind(id,who.uid,Date.now()+300000)])
 return json({grant,handle:who.handle})
}
async function recoveryAPI(req,env,owner,path){
 if(!owner.startsWith('bloom:'))return fail('Use your original sign-in provider.',403)
 const uid=owner.slice(6)
 if(path==='/api/recovery/send')return issueMail(req,env,uid)
 if(path==='/api/recovery/mfa'&&req.method==='POST'&&mailReady(env)){
 const input=await req.json()
 const row=(await env.DB.prepare('SELECT email FROM bloom_profiles WHERE uid=?').bind(uid).all()).results[0]
 if(!row?.email)return fail('Verify a recovery email first.')
 if(!input.check)return issueMail(req,env,uid,row.email)
 if(!await consumeMail(env,input.check,'login',uid))return invalidCode()
 await env.DB.prepare('UPDATE bloom_profiles SET mfa=? WHERE uid=?').bind(input.enable?1:0,uid).run()
 return json({ok:true})
 }
 if(path==='/api/recovery/pending'&&req.method==='POST'&&!mailReady(env)){
 const input=await req.json().catch(()=>null),email=normalizeEmail(input?.email)
 if(!validSignupEmail(email))return fail('Enter a valid email address.')
 const r=await env.DB.prepare('UPDATE bloom_profiles SET pending_email=? WHERE uid=? AND email IS NULL').bind(email,uid).run()
 return r.meta.changes?json({ok:true}):fail('Cannot change this address.',409)
 }
 if(path==='/api/recovery/status'){
 const result=(await env.DB.prepare('SELECT email,pending_email FROM bloom_profiles WHERE uid=?').bind(uid).all()).results[0]
 return json({email:result?.email||'',pending:result?.pending_email||''})
 }
 if(req.method!=='POST'||path!=='/api/recovery/confirm')return fail('Bad request')
 const address=await consumeMail(env,await req.json().catch(()=>null),'attach',uid)
 if(!address)return invalidCode()
 const linked=await env.DB.prepare('UPDATE OR IGNORE bloom_profiles SET pending_email=NULL,email=? WHERE uid=? AND email IS NULL').bind(address,uid).run()
 return linked.meta.changes?json({email:address}):fail('Address could not be linked.',409)
}
