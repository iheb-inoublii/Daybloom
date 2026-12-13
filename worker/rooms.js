const json=(val,status=200)=>Response.json(val,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error,status=400)=>json({error},status)
async function fingerprint(id){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id))
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
}
function randomCode(){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 return Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>chars[x%32]).join('')
}
async function rooms(req,db,key){
 if(req.method!=='POST')return fail('POST required',405)
 let b
 try{b=await req.json()}catch{return fail('Invalid request')}
 if(!b||JSON.stringify(b).length>26000)return fail('Invalid room request')
 let {op,code}=b,now=Date.now()
 const clean=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,'').trim().slice(0,n):''
 const alias=clean(b.alias,24)
 const sql=(q,...args)=>db.prepare(q).bind(...args)
 if(op==='create'){
  if(!alias||!clean(b.title,60))return fail('Enter a room name and nickname')
  if(!await allowed(db,'rooms:'+key,12,3600000))return fail('Room limit reached. Try again later.',429)
  code=randomCode()
  let r={host:key,title:clean(b.title,60),theme:0,music:0,end:0,mins:25,share:'',locked:false,members:[{id:key,alias,tag:crypto.randomUUID(),seen:now}]}
  await db.batch([sql('DELETE FROM study_rooms WHERE expires <= ?',now),sql('INSERT INTO study_rooms VALUES(?,?,0,?)',code,now+86400000,JSON.stringify(r))])
  return json({code})
 }
 if(typeof code!=='string'||!/^[A-Z2-9]{10}$/.test(code))return fail('Enter a 10-character code')
 for(let n=0;n<6;n++){
  let record=(await sql('SELECT * FROM study_rooms WHERE code=? AND expires>?',code,now).all()).results[0]
  if(!record)return fail('Room closed, expired or unknown',404)
  let r=JSON.parse(record.body),admin=key===r.host,who=r.members.find(m=>m.id===key)
  if(op==='join'){
   if(!alias)return fail('Choose a nickname')
   if(!who&&r.locked)return fail('This room is locked',403)
   if(!who&&r.members.length>=8)return fail('Room is full')
   if(!who){who={id:key,tag:crypto.randomUUID()};r.members.push(who)}
   who.alias=alias
  }
  if(!who)return fail('You are no longer in this room',403)
  let write=op!=='poll'||now-who.seen>18000
  if(write)who.seen=now
  if(op==='leave'&& !admin)r.members=r.members.filter(m=>m!==who)
  else if(op==='watch'){
   if(admin||!r.share||r.share!==b.share)return fail('Screen share has ended')
   who.watch=crypto.randomUUID();delete who.offer;delete who.answer
  }else if(op==='unwatch'){delete who.watch;delete who.offer;delete who.answer}
  else if(op==='answer'){
   if(!who.watch||who.watch!==b.watch||!who.offer||typeof b.sdp!=='string'||b.sdp.length>18000)return fail('Please reconnect')
   who.answer=b.sdp
  }else if(!['poll','join'].includes(op)){
   if(!admin)return fail('Only the room admin can do that',403)
   let target=r.members.find(m=>m.tag===b.tag&&m!==who)
   if(op==='leave'||op==='close'){
    await sql('DELETE FROM study_rooms WHERE code=?',code).run()
    return json({closed:true})
   }else if(op==='remove'&&target)r.members=r.members.filter(m=>m!==target)
   else if(op==='lock'&&!r.share)r.locked=!!b.value
   else if(op==='theme'&&[0,1,2,3].includes(b.value))r.theme=b.value
   else if(op==='music'&&[0,1,2,3].includes(b.value))r.music=b.value
   else if(op==='start'&&[5,15,25].includes(b.value)){r.mins=b.value;r.end=now+b.value*60000}
   else if(op==='reset')r.end=0
   else if(op==='share'){
    r.share=b.value?crypto.randomUUID():''
    for(let m of r.members){delete m.offer;delete m.answer;delete m.watch}
    if(r.share)r.locked=true
   }else if(op==='offer'&&target&&target.watch&&target.watch===b.watch&&typeof b.sdp==='string'&&b.sdp.length<18000)target.offer=b.sdp
   else return fail('Invalid room command')
  }
  if(write){
    let out=await sql('UPDATE study_rooms SET revision=revision+1, body=? WHERE code=? AND revision=?',JSON.stringify(r),code,record.revision).run()
    if(!out.meta.changes)continue
  }
  if(op==='leave')return json({closed:true})
  const host=r.members.find(m=>m.id===r.host)
  return json({code,admin,me:who.tag,now,expires:record.expires,title:r.title,theme:r.theme,music:r.music,end:r.end,mins:r.mins,locked:r.locked,share:now-host.seen<60000?r.share:'',
   members:r.members.map(m=>({tag:m.tag,alias:m.alias,host:m===host,active:now-m.seen<60000,...admin||m===who?{watch:m.watch,answer:admin?m.answer:undefined,offer:m===who?m.offer:undefined}:{}}))})
 }
 return fail('Room busy. Please retry.',409)
}
