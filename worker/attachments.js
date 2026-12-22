// Attachment metadata is part of the signed body. No permanent public object links.
async function messageFile(req,env,key,path,ctx){
 const db=env.DB,bucket=env.BUCKET
 if(!bucket)return fail('File storage is unavailable.',503)
 const match=path.match(/^\/api\/files\/([A-Z2-9]{10}|[a-f0-9-]{36})\/message\/([a-f0-9-]{36})$/)
 if(!match)return fail('Invalid file path.')
 const [,scope,id]=match,group=scope.length===10
 const sql=(q,...args)=>db.prepare(q).bind(...args),one=async(...q)=>(await sql(...q).all()).results[0]
 let groupList,recipient,chat,expires=Number.MAX_SAFE_INTEGER
 if(group){
  const record=await one('SELECT body,expires FROM study_rooms WHERE code=? AND expires>?',scope,Date.now())
  const room=record&&JSON.parse(record.body)
  if(!room?.members.some(m=>m.id===key))return fail('Room access required.',403)
  chat=room.chat||[];expires=record.expires
 }else{
  const edge=await one("SELECT thread,a,b FROM circle_edges WHERE thread=? AND state='active' AND (a=? OR b=?)",scope,key,key)
  if(!edge){
   groupList=await chatMembers(db,scope,key)
   if(!groupList.length)return fail('Friendship required.',403)
  }else recipient=edge.a===key?edge.b:edge.a
 }
 if(req.method==='GET'){
  const found=group?chat.some(m=>m.attachment?.id===id):await one("SELECT seq FROM circle_chat WHERE thread=? AND json_extract(attachment,'$.id')=? LIMIT 1",scope,id)
  if(!found)return fail('This attachment is unavailable.',404)
  const obj=await bucket.get(path)
  if(!obj)return fail('File unavailable.',404)
  return new Response(obj.body,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox"}})
 }
 const limit=10000000
 if(!+req.headers.get('content-length')||+req.headers.get('content-length')>limit+8192)return fail('Choose a file up to 10 MB.',413)
 if(!await allowed(db,'attachment:'+key,40,3600000))return fail('Upload limit reached. Try later.',429)
 const buf=await req.arrayBuffer(),bytes=new Uint8Array(buf)
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('')
 if(digest!==req.headers.get('X-File-Hash'))return fail('Upload incomplete.')
 const sep=bytes.indexOf(10),size=bytes.length-sep-1
 if(sep<1||sep>8192||size<1||size>limit)return fail('Choose a non-empty file up to 10 MB.')
 let meta
 try{meta=JSON.parse(new TextDecoder().decode(bytes.subarray(0,sep)))}catch{return fail('Invalid file details.')}
 if(typeof meta?.name!=='string'||typeof meta.text!=='string'||meta.text.length>(group?600:1000))return fail('Invalid file details.')
 const name=meta.name.replace(/[\x00-\x1f\x7f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g,'_').trim().slice(-140)
 if(!/^.+\.(pdf|docx|xlsx|pptx|txt|md|csv|odt|ods|odp|jpe?g|png|gif|webp|mp3|wav|m4a|mp4|webm|mov|zip)$/i.test(name))return fail('Unsupported file type.')
 const attachment={name,id,size},text=meta.text.trim()
 // Bind a batch to its sender and conversation, even in multi-user rooms.
 if(typeof meta.album==='string'&&/^[a-f0-9-]{36}$/.test(meta.album)&&/[.](png|gif|jpe?g|webp)$/i.test(name)){
  attachment.album=await fingerprint(key+':'+scope+':'+meta.album)
 }
 // Reserve bytes atomically across tabs. Failed storage writes release the reservation.
 const budget=await fingerprint('chatbytes:'+key+':'+Math.floor(Date.now()/86400000))
 await cleanFiles(env)
 const added=await sql('INSERT OR IGNORE INTO room_files VALUES(?,?)',path,expires).run()
 if(!added.meta.changes)return fail('This upload has already been processed.',409)
 let success=false,reserved=false
 try{
  const result=await sql('INSERT INTO bloom_limits(bucket,count,until_ms) VALUES(?,?,?) ON CONFLICT(bucket) DO UPDATE SET count=count+excluded.count WHERE count+excluded.count<=200000000',budget,size,Date.now()+86400000).run()
  if(!result.meta.changes)return fail('Daily chat upload limit reached. Try after midnight UTC.',429)
  reserved=true
  await bucket.put(path,buf.slice(sep+1))
  if(group){
   const response=await rooms(req,db,key,{op:'message',code:scope,text,attachment},{env,ctx})
   success=response.ok
   return response
  }
  if(groupList){
   const sent=await sql("INSERT INTO circle_chat(thread,sender,message,sent,attachment) SELECT thread,member,?,?,? FROM chat_members WHERE thread=? AND member=?",text,Date.now(),JSON.stringify(attachment),scope,key).run()
   if(!sent.meta.changes)return fail('Group closed.',403)
   success=true
   await pushChat(env,ctx,req,groupList.filter(m=>m.member!==key).map(m=>m.member),scope)
   return json({ok:true})
  }
  const ticket=crypto.randomUUID()
  const sent=await sql("INSERT INTO circle_chat(thread,sender,message,sent,attachment,delivery_key) SELECT thread,?,?,?,?,? FROM circle_edges WHERE thread=? AND state='active' AND (a=? OR b=?)",key,text,Date.now(),JSON.stringify(attachment),ticket,scope,key,key).run()
  if(!sent.meta.changes)return fail('Conversation closed.',403)
  success=true
  await pushChat(env,ctx,req,[recipient],scope,ticket)
  return json({ok:true})
 }finally{
  if(!success){
   if(reserved)await sql('UPDATE bloom_limits SET count=MAX(0,count-?) WHERE bucket=?',size,budget).run().catch(()=>{})
   await sql('UPDATE room_files SET expires=0 WHERE path=?',path).run()
   await cleanFiles(env).catch(()=>{})
  }
 }
}
