async function chatMembers(db,thread,key){
 return (await db.prepare("SELECT m.member,m.tag,m.seen,p.label FROM chat_members m JOIN circle_people p ON p.id=m.member WHERE m.thread=? AND EXISTS(SELECT 1 FROM chat_members WHERE thread=m.thread AND member=?)").bind(thread,key).all()).results
}
async function groupOperation(req,env,ctx,key,b){
 const db=env.DB,sql=(q,...args)=>db.prepare(q).bind(...args),thread=b.thread,now=Date.now()
 if(b.op==='newChat'){
  const title=typeof b.title==='string'?b.title.trim().slice(0,40):''
  if(!title||!Array.isArray(b.people)||b.people.length<2||b.people.length>11||!b.people.every(x=>typeof x==='string'))return fail('Select 2 to 11 friends and enter a name.')
  if(!await allowed(db,'newgroup:'+key,10,3600000))return fail('Please wait before creating more groups.')
  const friends=(await sql("SELECT CASE WHEN a=? THEN b ELSE a END AS id FROM circle_edges WHERE (a=? OR b=?) AND state='active' AND thread IN ("+b.people.map(()=>'?').join(',')+")",key,key,key,...b.people).all()).results
  if(friends.length!==b.people.length)return fail('Select accepted friends only.')
  const members=[key,...friends.map(f=>f.id)],id=crypto.randomUUID(),slots=members.map(()=>'?').join(',')
  if((await sql("SELECT 1 FROM circle_edges WHERE state='blocked' AND a IN ("+slots+") AND b IN ("+slots+") LIMIT 1",...members,...members).all()).results.length)return fail('These people cannot be added together.')
  await db.batch(members.map(x=>sql('INSERT INTO chat_members(thread,member,title,tag) VALUES(?,?,?,?)',id,x,title,crypto.randomUUID())))
  return json({thread:id})
 }
 const members=await chatMembers(db,thread,key),me=members.find(x=>x.member===key)
 if(!me)return fail('Group membership required.',403)
 if(b.op==='leaveChat'){
  await db.batch([sql('DELETE FROM chat_members WHERE thread=? AND member=?',thread,key),sql('DELETE FROM circle_typing WHERE thread=? AND sender=?',thread,key),sql('DELETE FROM circle_chat WHERE thread=? AND NOT EXISTS(SELECT 1 FROM chat_members WHERE thread=?)',thread,thread),sql("UPDATE room_files SET expires=0 WHERE path GLOB ? AND NOT EXISTS(SELECT 1 FROM chat_members WHERE thread=?)",'/api/files/'+thread+'/message/*',thread)])
  return json({ok:true})
 }
 if(b.op==='seen'&&Number.isSafeInteger(b.seq)){
  await sql('UPDATE chat_members SET seen=max(seen,?) WHERE member=? AND thread=? AND EXISTS(SELECT 1 FROM circle_chat WHERE thread=? AND seq=?)',b.seq,key,thread,thread,b.seq).run()
 }else if(b.op==='send'&&typeof b.text==='string'&&b.text.trim()&&b.text.length<=1000){
  const clientId=typeof b.clientId==='string'&&b.clientId.length===36?b.clientId:crypto.randomUUID()
  const sent=await sql("INSERT OR IGNORE INTO circle_chat(thread,sender,message,sent,details) SELECT thread,member,?,?,? FROM chat_members WHERE thread=? AND member=?",b.text.trim(),now,JSON.stringify({clientId}),thread,key).run()
  if(sent.meta.changes)await pushChat(env,ctx,req,members.filter(x=>x!==me).map(x=>x.member),thread)
 }else if(b.op==='messageAction'&&Number.isSafeInteger(b.seq)){
  const msg=(await sql('SELECT * FROM circle_chat WHERE thread=? AND seq=?',thread,b.seq).all()).results[0]
  if(!msg)return fail('Message unavailable')
  if(b.action==='react'&&['❤️','👍','😂','😮','😢','🔥','👏','🎉'].includes(b.text)){
   const path='$.votes."'+me.tag+'"'
   await sql("UPDATE circle_chat SET details=json_set(coalesce(details,'{}'),?,CASE WHEN json_extract(details,?)=? THEN '' ELSE ? END) WHERE thread=? AND seq=?",path,path,b.text,b.text,thread,b.seq).run()
  }else if(b.action==='edit'&&msg.sender===key&&typeof b.text==='string'&&b.text.trim()&&b.text.length<=1000){
   await sql("UPDATE circle_chat SET message=?,details=json_set(coalesce(details,'{}'),'$.edited',1,'$.history',json_insert(CASE WHEN json_array_length(details,'$.history')>=10 THEN json_remove(json_extract(details,'$.history'),'$[0]') ELSE coalesce(json_extract(details,'$.history'),'[]') END,'$[#]',message)) WHERE thread=? AND seq=?",b.text.trim(),thread,b.seq).run()
  }else if(b.action==='delete'&&msg.sender===key){
   await sql('DELETE FROM circle_chat WHERE thread=? AND seq=?',thread,b.seq).run()
   if(msg.attachment)await sql('UPDATE room_files SET expires=0 WHERE path=?','/api/files/'+thread+'/message/'+JSON.parse(msg.attachment).id).run()
  }else return fail('Action unavailable',403)
 }else return fail('Invalid group action')
}
async function extraChats(db,key,now){
 const rows=(await db.prepare(`SELECT m.thread,m.title,m.tag,
 (SELECT count(*) FROM chat_members a WHERE a.thread=m.thread) AS total,
 (SELECT count(*) FROM circle_chat c WHERE c.thread=m.thread AND c.sender<>m.member AND c.seq>m.seen) AS unread,
 (SELECT max(seq) FROM circle_chat c WHERE c.thread=m.thread AND c.sender<>m.member AND c.seq>m.seen) AS latestUnread,
 (SELECT max(expires) FROM circle_typing t WHERE t.thread=m.thread AND t.sender<>m.member) AS typingUntil
 FROM chat_members m WHERE member=? ORDER BY latestUnread DESC`).bind(key).all()).results
 return rows.map(r=>({...r,label:r.title,state:'group',group:true,typing:r.typingUntil>now}))
}
async function chatLookup(db,key,b){
 const thread=b.thread
 if(typeof thread!=='string')return fail('Choose a chat')
 const active=(await db.prepare("SELECT 1 FROM circle_edges WHERE thread=? AND state='active' AND (a=? OR b=?) UNION SELECT 1 FROM chat_members WHERE thread=? AND member=?").bind(thread,key,key,thread,key).all()).results.length
 if(!active)return fail('Conversation unavailable',403)
 if(b.op==='pinChat'&&Number.isSafeInteger(b.seq)){
  await db.prepare("UPDATE circle_chat SET details=json_set(coalesce(details,'{}'),'$.pinned',?) WHERE seq=? AND thread=? AND json_extract(details,'$.call') IS NULL").bind(b.pin?1:0,b.seq,thread).run()
  return json({ok:true})
 }
 const q=String(b.query||'').trim().slice(0,100)
 const rows=(await db.prepare(`SELECT seq,message,sent,sender=? AS mine,attachment,json_extract(details,'$.pinned') AS pinned FROM circle_chat WHERE thread=? AND json_extract(details,'$.call') IS NULL AND (CASE WHEN ?='' THEN json_extract(details,'$.pinned')=1 ELSE instr(lower(message||' '||coalesce(json_extract(attachment,'$.name'),'')),lower(?))>0 END) ORDER BY seq DESC LIMIT 50`).bind(key,thread,q,q).all()).results
 return json({rows:rows.map(r=>({...r,attachment:r.attachment?JSON.parse(r.attachment):null}))})
}
