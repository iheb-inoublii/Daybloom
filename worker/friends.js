// Public handles and random friend codes are separate from private planner data.
async function circlePerson(db,key,handle='',seen=0){
 const row=async()=> (await db.prepare('SELECT * FROM circle_people WHERE id=?').bind(key).all()).results[0]
 let me=await row()
 if(!me){
  await db.prepare('INSERT OR IGNORE INTO circle_people VALUES(?,?,?)').bind(key,handle||'#'+randomCode().toLowerCase(),seen).run()
  me=await row()
 }
 if(seen-me.seen>20000)await db.prepare('UPDATE circle_people SET seen=? WHERE id=?').bind(seen,key).run()
 return me
}
async function circleFind(db,handle){
 if(typeof handle!=='string')return
 handle=handle.trim().replace(/^@/,'').toLowerCase()
 if(!handleOK(handle)&&!/^#[a-z2-9]{10}$/.test(handle))return
 const target=(await db.prepare('SELECT * FROM circle_people WHERE label=?').bind(handle).all()).results[0]
 if(target)return target
 const row=(await db.prepare('SELECT uid FROM bloom_profiles WHERE handle=?').bind(handle).all()).results[0]
 if(row)return circlePerson(db,await fingerprint('bloom:'+row.uid),handle)
}
function callStatus(db,code,thread,state,start){
 const info=start?{call:state,ref:code,start}:{call:state}
 return db.prepare("UPDATE circle_chat SET details=? WHERE thread=? AND json_extract(details,'$.ref')=? AND json_extract(details,'$.call')='ringing'").bind(JSON.stringify(info),thread,code).run()
}
async function finishMissed(db,code,thread,recipient,push,origin){
 const done=await callStatus(db,code,thread,'missed')
 if(!done.meta.changes||!push?.env?.VAPID_JWK)return
 const task=voicePush(push.env,recipient,origin,{type:'missed',thread,code}).catch(()=>{})
 if(push.ctx?.waitUntil)push.ctx.waitUntil(task)
 else await task
}
function finishDuration(db,code,thread,end){
 return db.prepare("UPDATE circle_chat SET details=json_object('call','answered','duration',max(0,cast((?-json_extract(details,'$.start'))/1000 AS INTEGER))) WHERE thread=? AND json_extract(details,'$.ref')=? AND json_extract(details,'$.call')='answered' AND json_extract(details,'$.start') IS NOT NULL").bind(end,thread,code).run()
}
async function friendsApi(req,db,owner,key,path,env,ctx){
 const sql=(q,...args)=>db.prepare(q).bind(...args),one=async(...q)=>(await sql(...q).all()).results[0]
 const now=Date.now(),post=req.method==='POST'
 const local=owner.startsWith('bloom:')?await one('SELECT handle FROM bloom_profiles WHERE uid=?',owner.slice(6)):null
 const me=await circlePerson(db,key,local?.handle,now)
 let b={}
 if(post){
  try{b=await req.json()}catch{return fail('Invalid request')}
  if(!b||JSON.stringify(b).length>6000)return fail('Invalid message')
 }
 let thread=path.split('/')[3]||''
 if(post){
  const op=b.op
  if(!await allowed(db,'social:'+key,40,60000))return fail('Please wait a minute.',429)
  if(op==='request'&&!await allowed(db,'friends:'+key,25,3600000))return fail('Please try again in an hour.',429)
  const them=await circleFind(db,b.label)
  if(!them)return fail('Check the username or friend code.')
  if(them.id===key)return fail('That is your own account.')
  const [a,c]=[key,them.id].sort()
  const edge=await one('SELECT * FROM circle_edges WHERE a=? AND b=?',a,c)
  if(op==='request'){
   if(edge)return fail(edge.state==='active'?'You are already friends.':edge.state==='pending'?'There’s already a pending request.':'Request unavailable.')
   await sql("INSERT OR IGNORE INTO circle_edges VALUES(?,?,?,'pending',?)",a,c,key,crypto.randomUUID()).run()
  }else if(!edge||edge.state==='blocked'&&edge.sender!==key)return fail('Connection unavailable.',403)
  else if(op==='accept'&&edge.state==='pending'&&edge.sender!==key){
   await sql("UPDATE circle_edges SET state='active' WHERE thread=? AND state='pending' AND sender<>?",edge.thread,key).run()
  }else if(op==='remove'||op==='block'){
   const action=op==='block'?sql("UPDATE circle_edges SET state='blocked',sender=? WHERE thread=? AND state<>'blocked'",key,edge.thread):sql("DELETE FROM circle_edges WHERE thread=? AND (state<>'blocked' OR sender=?)",edge.thread,key)
   await db.batch([action,sql("DELETE FROM study_rooms WHERE json_extract(body,'$.direct')=?",edge.thread),sql('DELETE FROM circle_chat WHERE thread=?',edge.thread),sql('UPDATE room_files SET expires=0 WHERE path GLOB ?', '/api/files/'+edge.thread+'/message/*')])
   await cleanFiles(env).catch(()=>{})
  }else if(op==='dismissCall'&&edge.state==='active'&&b.thread===edge.thread&&Number.isSafeInteger(b.seq)){
   await sql("UPDATE circle_chat SET details=json_set(details,'$.dismissed',1) WHERE thread=? AND seq=? AND sender<>? AND json_extract(details,'$.call')='missed'",edge.thread,b.seq,key).run()
  }else if(op==='seen'&&edge.state==='active'&&b.thread===edge.thread&&Number.isSafeInteger(b.seq)){
   thread=edge.thread
   await sql('UPDATE circle_chat SET unread=0 WHERE thread=? AND sender<>? AND unread=1 AND seq<=? AND EXISTS (SELECT 1 FROM circle_chat WHERE thread=? AND seq=? AND sender<>?)',thread,key,b.seq,thread,b.seq,key).run()
  }else if(op==='messageAction'&&edge.state==='active'&&b.thread===edge.thread&&Number.isSafeInteger(b.seq)){
   thread=edge.thread
   let msg=await one('SELECT sender,details,attachment FROM circle_chat WHERE thread=? AND seq=?',thread,b.seq)
   if(!msg)return fail('Message unavailable')
   const info=JSON.parse(msg.details||'{}'),mine=msg.sender===key
   if(info.call)return fail('Call history is read-only.',403)
   if(b.action==='delete'&&mine){
    await sql('DELETE FROM circle_chat WHERE thread=? AND seq=? AND sender=?',thread,b.seq,key).run()
    if(msg.attachment)await sql('UPDATE room_files SET expires=0 WHERE path=?','/api/files/'+thread+'/message/'+JSON.parse(msg.attachment).id).run()
   }else if(b.action==='react'){
    const k=mine?'author':'recipient',emoji=b.text??'❤️'
    if(!['❤️','👍','😂','😮','😢','🔥','👏','🎉'].includes(emoji))return fail('Invalid reaction')
    await sql("UPDATE circle_chat SET details=json_set(coalesce(details,'{}'),?,?) WHERE thread=? AND seq=?",'$.'+k,info[k]===emoji?'':emoji,thread,b.seq).run()
   }else if(b.action==='edit'&&mine&&typeof b.text==='string'&&b.text.trim()&&b.text.length<=1000){
    await sql("UPDATE circle_chat SET message=?,unread=1,details=json_set(coalesce(details,'{}'),'$.edited',1) WHERE thread=? AND seq=? AND sender=?",b.text.trim(),thread,b.seq,key).run()
   }else return fail('Action unavailable',403)
  }else if(op==='send'&&edge.state==='active'){
   const msg=typeof b.text==='string'?b.text.trim():''
   if(!msg||msg.length>1000)return fail('Write a message up to 1,000 characters.')
   thread=edge.thread
   const sent=await sql("INSERT INTO circle_chat(thread,sender,message,sent) SELECT thread,?,?,? FROM circle_edges WHERE thread=? AND state='active'",key,msg,now,thread).run()
   if(!sent.meta.changes)return fail('This conversation has closed.',403)
   await pushChat(env,ctx,req,[them.id],thread)
  }else return fail('Action unavailable.',403)
 }
 const results=(await sql(`SELECT e.thread,e.state,e.sender=? AS outgoing,p.label,p.seen,
 (SELECT max(seq) FROM circle_chat m WHERE m.thread=e.thread AND m.sender<>? AND unread=1) AS latestUnread,
 (SELECT count(*) FROM circle_chat m WHERE m.thread=e.thread AND m.sender<>? AND unread=1) AS unread,
 (SELECT max(seq) FROM circle_chat m WHERE m.thread=e.thread) AS recent
 FROM circle_edges e JOIN circle_people p ON p.id=CASE WHEN e.a=? THEN e.b ELSE e.a END
 WHERE (e.a=? OR e.b=?) AND (e.state<>'blocked' OR e.sender=?) ORDER BY recent DESC, p.label`,key,key,key,key,key,key,key).all()).results
 const contacts=results.map(x=>({thread:x.thread,label:x.label,state:x.state==='pending'?(x.outgoing?'sent':'incoming'):x.state,online:x.state==='active'&&now-x.seen<55000,unread:x.unread,latestUnread:x.latestUnread}))
 const recentCalls=(await sql(`SELECT c.seq,c.sent,c.thread,c.sender,c.details,e.a,e.b,s.expires
 FROM circle_edges e JOIN circle_chat c ON c.thread=e.thread
 LEFT JOIN study_rooms s ON s.code=json_extract(c.details,'$.ref')
 WHERE (e.a=? OR e.b=?) AND e.state='active' AND json_extract(c.details,'$.call') IS NOT NULL
 ORDER BY c.seq DESC LIMIT 20`,key,key).all()).results
 const calls=[]
 for(const row of recentCalls){
  const info=JSON.parse(row.details)
  if(info.call==='ringing'&&info.track&&row.sent+40000<=now){
   await finishMissed(db,info.ref,row.thread,row.a===row.sender?row.b:row.a,{env,ctx},new URL(req.url).origin)
   info.call='missed'
  }
  if(info.call==='answered'&&info.start&&row.expires&&row.expires<=now){
   const end=Math.max(info.start,row.expires-75000)
   await finishDuration(db,info.ref,row.thread,end)
   info.duration=Math.floor((end-info.start)/1000)
  }
  if(info.call==='ringing'&&!info.track)continue
  calls.push({thread:row.thread,seq:row.seq,sent:row.sent,mine:row.sender===key,call:info.call,duration:info.duration,dismissed:!!info.dismissed})
 }
 const opened=contacts.find(x=>x.thread===thread&&x.state==='active')
 let messages=[]
 if(opened){
  messages=(await sql('SELECT seq,sender=? AS mine,message,sent,unread,attachment,details FROM circle_chat WHERE thread=? ORDER BY seq DESC LIMIT 100',key,thread).all()).results.reverse()
  for(const m of messages){
   if(m.attachment)m.attachment=JSON.parse(m.attachment)
   m.info=JSON.parse(m.details||'{}');delete m.details
   if(m.info.call==='ringing'){
    const live=m.sent+40000>now&&await one("SELECT code FROM study_rooms WHERE code=? AND expires>? AND json_extract(body,'$.direct')=? AND json_extract(body,'$.ring')=1",m.info.ref,now,thread)
    m.info={call:live?'ringing':'missed'}
   }
   delete m.info.ref
  }
 }
 const incoming=await one("SELECT code,expires,json_extract(body,'$.direct') AS thread FROM study_rooms WHERE expires>? AND expires<=? AND json_extract(body,'$.recipient')=? AND json_extract(body,'$.ring')=1 LIMIT 1",now,now+40000,key)
 const phone=incoming&&contacts.some(x=>x.thread===incoming.thread&&x.state==='active')?{code:incoming.code,thread:incoming.thread,left:incoming.expires-now}:null
 return json({label:me.label,contacts,messages,calls,phone,thread:opened?.thread||''})
}
