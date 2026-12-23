async function startDevice(req,db,uid,rest={}){
 const token=crypto.randomUUID(),expires=Date.now()+2592000000
 const agent=req.headers.get('user-agent')||''
 const label=/iPhone|iPad/.test(agent)?'iOS':/Android/.test(agent)?'Android':/Windows/.test(agent)?'Windows':/Mac/.test(agent)?'Mac':'Browser'
 await db.prepare('INSERT INTO devices VALUES(?,?,?,?)').bind(await fingerprint(token),uid,label,expires).run()
 return json({uid,now:Date.now(),token,...rest})
}
async function backup(env,key,records){
 if(!env.BUCKET)return
 const day=new Date().toISOString().slice(0,10),path='backup/'+key+'/'
 const sql=(q,...args)=>env.DB.prepare(q).bind(...args)
 const added=await sql('INSERT OR IGNORE INTO activity_copies VALUES(?,?)',key,day).run()
 if(!added.meta.changes)return
 try{
 const snapshot=typeof records==='function'?await records():records
 await env.BUCKET.put(path+day,JSON.stringify(snapshot))
 }catch(e){await sql('DELETE FROM activity_copies WHERE owner=? AND day=?',key,day).run();throw e}
 const old=(await sql('SELECT day FROM activity_copies WHERE owner=? ORDER BY day DESC LIMIT 10 OFFSET 7',key).all()).results
 for(const x of old){await env.BUCKET.delete([path+x.day]);await sql('DELETE FROM activity_copies WHERE owner=? AND day=?',key,x.day).run()}
}
async function community(req,env,owner,key){
 if(req.method!=='POST')return fail('POST required',405)
 const b=await req.json().catch(()=>null)
 if(!b||JSON.stringify(b).length>48000)return fail('Invalid request')
 const db=env.DB,sql=(q,...args)=>db.prepare(q).bind(...args),one=async(...q)=>(await sql(...q).all()).results[0]
 const uid=owner.startsWith('bloom:')?owner.slice(6):null,now=Date.now(),current=await fingerprint(req.headers.get('X-Device')||'')
 if(['pushInfo','pushOn','pushOff','pushTest'].includes(b.op))return pushAction(req,env,key,b)
 if(['bookList','bookDelete','bookGrant'].includes(b.op))return bookApi(env,key,b)
 if(b.op==='germanStatus'||b.op==='germanTurn')return germanCoach(env,key,b)
 if(b.op==='giphyKey'){
  // Keys are strictly account-scoped, including pre-existing shared rows.
  if(b.action==='remove'){
   await sql('DELETE FROM chat_giphy_keys WHERE owner=?',key).run()
  }else if(b.action==='save'&&typeof b.value==='string'&&/^[a-zA-Z0-9_-]{8,128}$/.test(b.value)){
   await sql('INSERT OR REPLACE INTO chat_giphy_keys(owner,api_key,shared) VALUES(?,?,0)',key,b.value).run()
  }else if(b.action!=='read')return fail('Invalid key request.')
  const mine=await one('SELECT api_key FROM chat_giphy_keys WHERE owner=?',key)
  return json({value:mine?.api_key||''})
 }
 if(b.op==='party')return partyApi(db,key,b)
 if(b.op==='deleteAccount')return deleteProfile3(env,owner,key,uid,b)
 if(b.op==='calendarLink'||b.op==='focusLink'){
  const table=b.op==='calendarLink'?'calendar_links':'focus_links'
  if(b.action==='create'){
   const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
   await sql('INSERT OR REPLACE INTO '+table+'(owner,digest) VALUES(?,?)',owner,await fingerprint(token)).run()
   return json({token})
  }
  if(b.action==='revoke')await sql('DELETE FROM '+table+' WHERE owner=?',owner).run()
  return json({linked:!!await one('SELECT 1 FROM '+table+' WHERE owner=?',owner)})
 }
 if(b.op==='jobFeed'){if(!await allowed(db,'feed:'+key,20,60000))return fail('Please wait before refreshing.',429);return json(await jobFeed())}
 if(b.op==='settings'){
 const list=uid?(await sql('SELECT * FROM devices WHERE account=? AND expires>? ORDER BY expires DESC',uid,now).all()).results.map(d=>({label:d.label,expires:d.expires,id:d.token,current:d.token===current})):[]
 const copies=(await sql('SELECT day FROM activity_copies WHERE owner=? ORDER BY day DESC LIMIT 7',key).all()).results
 const user=uid?await one('SELECT email,mfa FROM bloom_profiles WHERE uid=?',uid):null
 return json({list,copies,alerts:!!env.VAPID_JWK,scheduler:!!env.CRON_SECRET,verified:!!user?.email,mfa:!!user?.mfa,relay:!!((env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN)||(env.TURN_SECRET&&env.TURN_URL))})
 }
 if(b.op==='revoke'&&uid){
 await sql('UPDATE devices SET expires=0 WHERE token=? AND account=?',b.id,uid).run()
 await sql('DELETE FROM web_devices WHERE device=? AND owner=?',b.id,key).run()
 return json({ok:true})
 }
 if(b.op==='copy'&&typeof b.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(b.day)){
 const object=await env.BUCKET.get('backup/'+key+'/'+b.day)
 if(!object)return fail('Copy unavailable')
 return new Response(object.body,{headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}})
 }
 if(b.op==='relay'){
 if(!env.TURN_SECRET&&!(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN))return json([])
 const record=await one('SELECT body FROM study_rooms WHERE code=? AND expires>?',String(b.code||''),now)
 if(!record||!JSON.parse(record.body).members.some(m=>m.id===key&&!m.gone&&now-m.seen<150000))return fail('Join a room first.',403)
 if(!await allowed(db,'turn:'+key,20,3600000))return fail('Please wait before reconnecting.',429)
 if(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN){
 try{
 const res=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.TURN_KEY_ID)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({ttl:14400}),signal:AbortSignal.timeout(5000)})
 if(!res.ok)throw Error()
 const {iceServers}=await res.json()
 const servers=iceServers.map(s=>({urls:[].concat(s.urls).filter(x=>/^turns?:/.test(x)&&!/:53(?:[?]|$)/.test(x)),username:s.username,credential:s.credential})).filter(s=>s.urls.length&&s.username&&s.credential)
 if(!servers.length)throw Error()
 return json(servers)
 }catch{return fail('Relay unavailable. Trying a direct connection.',503)}
 }
 if(!env.TURN_SECRET||!/^turns?:/.test(env.TURN_URL||''))return json([])
 const username=Math.floor(now/1000+86400)+':'+crypto.randomUUID()
 const h=await crypto.subtle.importKey('raw',packText(env.TURN_SECRET),{name:'HMAC',hash:'SHA-1'},false,['sign'])
 const credential=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',h,packText(username)))))
 return json([{urls:env.TURN_URL,username,credential}])
 }
 if(b.op==='league'&&/^\d{4}-\d\d-\d\d$/.test(b.week)){
  if(!await allowed(db,'leagues:'+key,30,60000))return fail('Try again later.',429)
  return json((await sql("SELECT p.label,json_extract(c.body,'$.publicMinutes') AS minutes FROM member_cards c JOIN circle_people p ON p.id=c.owner WHERE json_extract(c.body,'$.publicWeek')=? AND NOT EXISTS(SELECT 1 FROM circle_edges e WHERE e.state='blocked' AND ((e.a=? AND e.b=c.owner) OR (e.b=? AND e.a=c.owner))) ORDER BY minutes DESC,p.label LIMIT 50",b.week,key,key).all()).results)
 }
 if(b.op==='card'){
 const photo=typeof b.photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.photo)?b.photo:''
 const body={photo,bio:String(b.bio||'').slice(0,120),name:String(b.name||'').slice(0,24),week:String(b.week||'').slice(0,10),minutes:Number.isInteger(b.minutes)?Math.min(10080,Math.max(0,b.minutes)):null}
 const count=(n,max=1000000)=>Number.isInteger(n)&&n>=0&&n<=max?n:0
  if(['Studying','Busy','Invisible'].includes(b.presence))body.presence=b.presence
  if(b.league&&/^\d{4}-\d\d-\d\d$/.test(b.publicWeek)){body.publicWeek=b.publicWeek;body.publicMinutes=count(b.publicMinutes,10080)}
  if(['German','Programming','Career','Languages','Exam prep','General study'].includes(b.partner))body.partner=b.partner
  const g=b.garden,v=b.activity
  if(b.banner)body.banner=count(b.banner,2)
  if(g)body.garden={craft:count(g.craft,3),i:count(g.i,11),bond:count(g.bond),total:count(g.total),build:[0,1,2,3].filter(i=>Array.isArray(g.build)&&g.build.includes(i)),look:count(g.look,3),scene:count(g.scene,11),title:String(g.title||'').slice(0,30)}
  if(v)body.activity={week:String(v.week).slice(0,10),minutes:count(v.minutes,10080),tasks:count(v.tasks),workouts:count(v.workouts,7),habits:count(v.habits),cards:count(v.cards)}
  await sql('INSERT OR REPLACE INTO member_cards VALUES(?,?)',key,JSON.stringify(body)).run()
 return json({ok:true})
 }
 if(b.op==='gardens'||b.op==='playdate'){
 const friends=` FROM circle_edges e JOIN circle_people p ON p.id=CASE WHEN e.a=? THEN e.b ELSE e.a END
 JOIN member_cards c ON c.owner=p.id LEFT JOIN member_cards mine ON mine.owner=?
 LEFT JOIN garden_playdates d ON d.thread=e.thread AND d.sender=p.id AND d.sent>?
 WHERE (e.a=? OR e.b=?) AND e.state='active' AND json_type(c.body,'$.garden')='object'`
 const params=[key,key,now-604800000,key,key]
 if(b.op==='gardens'){
  const rows=await sql(`SELECT p.label,json_extract(c.body,'$.name') AS name,json_extract(c.body,'$.garden') AS garden,
  CASE WHEN d.visitor=json_extract(c.body,'$.garden.i') AND d.host=json_extract(mine.body,'$.garden.i') THEN d.game END AS replay`+friends+' ORDER BY d.sent DESC,p.label',...params).all()
  return json(rows.results.map(r=>({...r,garden:JSON.parse(r.garden)})))
 }
 if(!Number.isInteger(b.game)||b.game<0||b.game>3||typeof b.label!=='string')return fail('Invalid playdate')
 if(!await allowed(db,'garden:'+key,20,60000))return fail('Try again in a minute.',429)
 const result=await sql(`INSERT OR REPLACE INTO garden_playdates(thread,sender,game,visitor,host,sent)
 SELECT e.thread,?,?,json_extract(mine.body,'$.garden.i'),json_extract(c.body,'$.garden.i'),?`+friends+
 " AND p.label=? AND json_extract(mine.body,'$.garden.i')=? AND json_extract(c.body,'$.garden.i')=?",
 key,b.game,now,...params,b.label,b.visitor,b.host).run()
 return result.meta.changes?json({ok:true}):fail('Both gardens must be shared with the same pets. Reopen Friends’ gardens to refresh.',403)
 }
 if(b.op==='directory'){
 const list=(await sql("SELECT p.label,c.body FROM circle_edges e JOIN circle_people p ON p.id=CASE WHEN e.a=? THEN e.b ELSE e.a END JOIN member_cards c ON c.owner=p.id WHERE (e.a=? OR e.b=?) AND e.state='active' LIMIT 60",key,key,key).all()).results
 return json(list.map(x=>({label:x.label,...JSON.parse(x.body)})))
 }
 if(b.op==='report'&&b.details&&await allowed(db,'reports:'+key,8,3600000)){
 const person=await circleFind(db,b.label)
 if(!person)return fail('Unknown account')
 await sql('INSERT INTO user_reports VALUES(?,?,?,?,?)',crypto.randomUUID(),key,person.id,String(b.details).slice(0,1000),now).run()
 return json({ok:true})
 }
 return fail('Action unavailable')
}
function servePlus(path){
 if(path==='/de-local.js')return new Response(unpack64(ASSET[path]),{headers:{'Content-Type':'text/javascript;charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'wasm-unsafe-eval' https://cdn.jsdelivr.net blob:; connect-src https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co; worker-src blob:"}})
 if(path==='/thorsten-1.js')return new Response(unpack64(ASSET[path]),{headers:{'Content-Type':'text/javascript;charset=utf-8','Cache-Control':'public,max-age=86400','Content-Security-Policy':"default-src 'none'; script-src 'wasm-unsafe-eval'; connect-src blob: https://cdn.jsdelivr.net https://huggingface.co https://*.hf.co https://*.huggingface.co"}})
 if(path==='/german-v1.js'){
 const body=new Response(Uint8Array.from(atob(ASSET[path]),c=>c.charCodeAt(0))).body.pipeThrough(new DecompressionStream('gzip'))
 return new Response(body,{headers:{'Content-Type':'text/javascript;charset=utf-8','Cache-Control':'public,max-age=604800','Content-Security-Policy':"default-src 'none'"}})
 }
 if(path==='/manifest.webmanifest')return new Response(JSON.stringify({name:'Daybloom',short_name:'Daybloom',start_url:'/',scope:'/',display:'standalone',background_color:'#f8f9fd',theme_color:'#7052e9',icons:[192,512].map(n=>({src:'/app-'+n+'.png',type:'image/png',sizes:n+'x'+n}))}),{headers:{'Content-Type':'application/manifest+json'}})
 if(!Object.hasOwn(ASSET,path))return
 if(path==='/anki/read.js')return new Response(atob(ASSET[path]),{headers:{'Content-Type':'text/javascript','Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'"}})
 const type=path.endsWith('.jpg')?'image/jpeg':path.endsWith('.json')?'application/json':path.endsWith('.wasm')?'application/wasm':path.endsWith('.png')?'image/png':path.endsWith('.zip')?'application/zip':'text/javascript'
 return new Response(Uint8Array.from(atob(ASSET[path]),c=>c.charCodeAt(0)),{headers:{'Content-Type':type,'Cache-Control':path==='/sw.js'?'no-cache':'public, max-age=3600'}})
}
