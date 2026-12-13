async function cleanFiles(env){
 if(!env.BUCKET)return
 const expired=(await env.DB.prepare('SELECT path FROM room_files WHERE expires<=? LIMIT 50').bind(Date.now()).all()).results
 if(expired.length){
  await env.BUCKET.delete(expired.map(r=>r.path))
  await env.DB.batch(expired.map(r=>env.DB.prepare('DELETE FROM room_files WHERE path=?').bind(r.path)))
 }
}
async function roomFile(req,env,key,path){
 const db=env.DB
 const [, , ,code,kind,id]=path.split('/')
 if(!env.BUCKET)return fail('File storage is unavailable.',503)
 if(!/^\/api\/files\/[A-Z2-9]{10}\/(cover|track)\/[a-f0-9-]{36}$/.test(path))return fail('Invalid file path.')
 const record=(await db.prepare('SELECT body,expires FROM study_rooms WHERE code=? AND expires>?').bind(code,Date.now()).all()).results[0]
 if(!record)return fail('Room expired',404)
 const r=JSON.parse(record.body)
 if(!r.members.some(m=>m.id===key))return fail('Join the room first.',403)
 if(req.method==='GET'){
  if(r[kind]?.id!==id)return fail('This file has changed.',404)
  const obj=await env.BUCKET.get(path)
  if(!obj)return fail('File unavailable.',404)
  return new Response(obj.body,{headers:{'Content-Type':kind==='cover'?'image/jpeg':'audio/mpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}})
 }
 if(r.host!==key)return fail('Only the host can upload files.',403)
 const limit=kind==='cover'?2000000:15000000
 if(!+req.headers.get('content-length')||+req.headers.get('content-length')>limit)return fail('Check the file size.',413)
 if(!await allowed(db,'upload:'+key,24,3600000))return fail('Upload limit reached. Try later.',429)
 const buf=await req.arrayBuffer(),bytes=new Uint8Array(buf)
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('')
 if(!bytes.length||bytes.length>limit||digest!==req.headers.get('X-File-Hash'))return fail('Upload incomplete.')
 if(kind==='cover'?!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255):!(bytes[0]===73&&bytes[1]===68&&bytes[2]===51||bytes[0]===255&&(bytes[1]&224)===224))return fail('Use a valid photo or MP3 file.')
 await cleanFiles(env)
 const added=await db.prepare('INSERT OR IGNORE INTO room_files VALUES(?,?)').bind(path,record.expires).run()
 if(!added.meta.changes)return fail('Please retry the upload.')
 await env.BUCKET.put(path,buf)
 return rooms(req,db,key,{op:'upload',code,kind,id})
}
