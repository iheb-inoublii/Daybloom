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
async function roomPassword(value,salt){
 const encoder=new TextEncoder()
 const k=await crypto.subtle.importKey('raw',encoder.encode(value),'PBKDF2',false,['deriveBits'])
 return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),hash:'SHA-256',iterations:100000},k,256))).join('.')
}
async function rooms(req,db,key,upload=null,push=null){
 if(req.method!=='POST')return fail('POST required',405)
 let b
 try{b=upload||await req.json()}catch{return fail('Invalid request')}
 if(!b||JSON.stringify(b).length>(['signal','packet'].includes(b.op)?80000:26000))return fail('Invalid room request')
 let {op,code}=b,now=Date.now()
 const clean=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,'').trim().slice(0,n):''
 const alias=clean(b.alias,24)
 const sql=(q,...args)=>db.prepare(q).bind(...args)
 if(op==='phoneDial'){
  if(typeof b.thread!=='string'||typeof b.client!=='string'||b.client.length!==36)return fail('Choose an active friend.')
  const pair=(await sql("SELECT * FROM circle_edges WHERE thread=? AND state='active' AND (a=? OR b=?)",b.thread,key,key).all()).results[0]
  if(!pair)return fail('Only accepted friends can call.',403)
  if(!await allowed(db,'phone:'+key,8,60000))return fail('Please wait before calling again.',429)
  const other=pair.a===key?pair.b:pair.a
  const contacts=(await sql('SELECT id,label FROM circle_people WHERE id IN (?,?)',key,other).all()).results
  const members=[key,other].map(id=>({id,alias:contacts.find(x=>x.id===id).label,tag:crypto.randomUUID(),seen:now}))
  members[0].client=b.client
  const value={reject:crypto.randomUUID(),direct:pair.thread,host:key,recipient:other,ring:true,members,locked:true,theme:0,music:0,title:'Private call',share:'',mins:25,end:0}
  const code=randomCode()
  const written=await sql("INSERT INTO study_rooms SELECT ?,?,0,? WHERE NOT EXISTS (SELECT 1 FROM study_rooms WHERE expires>? AND json_extract(body,'$.direct') IS NOT NULL AND (json_extract(body,'$.host') IN (?,?) OR json_extract(body,'$.recipient') IN (?,?)))",code,now+40000,JSON.stringify(value),now,key,other,key,other).run()
  if(!written.meta.changes)return fail('One of you is already in a call. Try again shortly.',409)
  await sql("INSERT INTO circle_chat(thread,sender,message,sent,unread,details) SELECT thread,?,'Voice call',?,0,? FROM circle_edges WHERE thread=? AND state='active'",key,now,JSON.stringify({call:'ringing',ref:code,track:true}),pair.thread).run()
  if(push?.env?.VAPID_JWK){
   const work=voicePush(push.env,other,new URL(req.url).origin,{type:'voice',code,expires:now+40000,reject:value.reject}).catch(()=>{})
   if(push.ctx?.waitUntil)push.ctx.waitUntil(work)
   else await work
  }
  return json({code,ringing:true})
 }
 if(op==='publicRooms'){
  if(!await allowed(db,'discover:'+key,24,60000))return fail('Try again in a minute.',429)
  const rows=(await sql("SELECT code,json_extract(body,'$.title') AS title,json_array_length(json_extract(body,'$.members')) AS size FROM study_rooms WHERE expires>? AND json_extract(body,'$.listed')=1 AND json_extract(body,'$.locked')=0 AND json_extract(body,'$.members[0].seen')>? AND json_extract(body,'$.members[0].gone') IS NULL AND json_array_length(json_extract(body,'$.members'))<8 LIMIT 30",now,now-60000).all()).results
  return json({rooms:rows})
 }
 if(op==='inbox'){
  const rows=(await sql('SELECT i.code,i.title,i.sender FROM room_invitations i JOIN study_rooms s ON s.code=i.code WHERE member=? AND i.expires>? AND s.expires>? ORDER BY i.expires DESC LIMIT 12',key,now,now).all()).results
  return json({invites:rows})
 }
 if(op==='decline'){await sql('DELETE FROM room_invitations WHERE member=? AND code=?',key,code).run();return json({ok:true})}
 if(op==='create'){
  if(!alias||!clean(b.title,60))return fail('Enter a room name and nickname')
  if(!await allowed(db,'rooms:'+key,12,3600000))return fail('Room limit reached. Try again later.',429)
  code=randomCode()
  let r={host:key,title:clean(b.title,60),theme:0,music:0,end:0,mins:25,share:'',locked:false,members:[{id:key,alias,tag:crypto.randomUUID(),seen:now}]}
  if(b.access==='Public')r.listed=true
  if(b.access==='Password'){
   if(typeof b.password!=='string'||b.password.length<10||b.password.length>100)return fail('Choose a room password of 10–100 characters')
   r.salt=crypto.randomUUID();r.secret=await roomPassword(b.password,r.salt)
  }
  await db.batch([sql('DELETE FROM room_signals WHERE expires<=?',now),sql('DELETE FROM room_invitations WHERE expires<=?',now),sql('DELETE FROM study_rooms WHERE expires <= ?',now),sql('INSERT INTO study_rooms VALUES(?,?,0,?)',code,now+86400000,JSON.stringify(r))])
  const created=json({code});created.headers.set('X-Room-Cleanup','1');return created
 }
 if(typeof code!=='string'||!/^[A-Z2-9]{10}$/.test(code))return fail('Enter a 10-character code')
 if(op==='gameCall'){
  if(!code.startsWith('GC'))return fail('Unknown game.',404)
  const game=(await sql('SELECT body,expires FROM game_rooms WHERE code=? AND expires>?',code.slice(2),now).all()).results[0]
  if(!game)return fail('Game closed.',404)
  const players=JSON.parse(game.body).players
  if(!players.some(p=>p.key===key))return fail('Join this game before calling.',403)
  const initial={game:code.slice(2),host:players[0].key,title:'Game call',members:[],locked:true,share:'',music:0,mins:25,end:0,theme:0}
  await sql('INSERT OR IGNORE INTO study_rooms VALUES(?,?,0,?)',code,game.expires,JSON.stringify(initial)).run()
 }
 for(let n=0;n<6;n++){
  op=b.op
  let record=(await sql('SELECT * FROM study_rooms WHERE code=? AND expires>?',code,now).all()).results[0]
  if(!record)return fail('Room closed, expired or unknown',404)
  let r=JSON.parse(record.body),admin=key===r.host,who=r.members.find(m=>m.id===key)
  let match
  const silence=m=>match?.game===0&&match.phase!=='end'&&match.phase!=='lobby'?
   match.players.find(p=>p.key===m.id)?.out?'Spectating':match.phase==='night'?'Night':'':''
  if(r.game){
   if(!['gameCall','media','moderate','signal','poll','repair','packet','backup','bye','depart','call'].includes(op)||op==='call'&&b.value)return fail('Game call only.',403)
   const game=(await sql('SELECT body FROM game_rooms WHERE code=? AND expires>?',r.game,now).all()).results[0]
   if(!game)return fail('Game closed.',404)
   match=JSON.parse(game.body)
   const players=match.players,player=players.find(p=>p.key===key)
   if(!player||typeof b.client!=='string'||b.client.length!==36)return fail('Join the game first.',403)
   r.host=players[0].key;admin=r.host===key
   r.members=r.members.filter(m=>players.some(p=>p.key===m.id))
   if(op==='gameCall'){
    if(!who){who={id:key,tag:crypto.randomUUID()};r.members.push(who)}
    who.alias=player.name;who.seen=now;who.client=b.client;delete who.gone
    op='call';b.value=true
   }else if(!who||who.client!==b.client)return fail('Game call ended or moved to another tab.',403)
  }else if(op==='gameCall')return fail('Game call unavailable.',409)
  if(r.direct){
   if(!who||typeof b.client!=='string'||b.client.length!==36)return fail('Private call',403)
   const endDirect=async()=>{
    if(r.ring&&!admin&&b.op==='phoneEnd')await callStatus(db,code,r.direct,'declined')
    else if(r.ring)await finishMissed(db,code,r.direct,r.recipient,push,new URL(req.url).origin)
    else await finishDuration(db,code,r.direct,now)
    await db.batch([sql('DELETE FROM study_rooms WHERE code=?',code),sql('DELETE FROM room_signals WHERE code=?',code)])
    return json({closed:true})
   }
   if(!r.ring||admin){
    if(who.client!==b.client)return fail('Call handled on another tab.',403)
   }
   if(['phoneEnd','bye','depart','leave'].includes(b.op)||b.op==='call'&&!b.value)return endDirect()
   if(r.ring){
    if(admin&&b.op==='phoneWait')return json({ringing:true})
    if(admin||b.op!=='phoneAnswer')return fail('Call is still ringing.',403)
    who.client=b.client;r.ring=false
    for(const m of r.members){m.call=crypto.randomUUID();m.seen=now}
    op='poll'
   }else if(b.op==='phoneWait'&&admin)op='poll'
   else if(!['poll','media','signal','packet','repair','backup'].includes(b.op))return fail('Private call only.',403)
   if(r.members.some(m=>now-m.seen>60000))return endDirect()
   record.expires=now+75000
  }else if(b.op?.startsWith?.('phone'))return fail('Unknown call.',404)
  r.bans??=[];r.chat??=[]
  const departed=(m,reason,at=now)=>{
   r.departures=[{id:m.id,alias:m.alias,at,reason},...(r.departures||[]).filter(x=>x.id!==m.id)].slice(0,8)
  }
  let pruned=false
  for(const m of [...r.members]){
   if(m===who&&op==='join')continue
   if(m.gone&&m.id===r.host)continue
   if(m.gone?now-m.gone<15000:now-m.seen<150000)continue
   if(!m.gone)departed(m,'Disconnected',m.seen+150000)
   if(m.id===r.host){m.gone=now;r.share='';delete m.call;m.cam=m.mic=false}
   else{r.members=r.members.filter(x=>x!==m);if(m===who)who=null}
   pruned=true
  }
  const target=r.members.find(m=>m.tag===b.tag&&m!==who)
  const pairKey=m=>[who.call,m.call].sort().join(':')
  const attempt=m=>r.repairs?.[pairKey(m)]||0
  const signalKey=(src,round)=>round?src+':'+round:src
  const drop=m=>{delete m.call;delete m.backup;m.mic=false;m.cam=false}
  if(op==='join'){
   if(!alias)return fail('Choose a nickname')
   if(!who&&r.bans.some(m=>m.id===key))return fail('The admin removed you from this room.',403)
   if(!who&&r.secret){
    if(n===0&&!await allowed(db,'pass:'+key,10,60000))return fail('Try again in a minute.',429)
    if(typeof b.password!=='string'||b.password.length>100||await roomPassword(b.password,r.salt)!==r.secret)return fail('Check the room password.',403)
   }
   if(!who&&r.locked&&(r.share||!(await sql('SELECT code FROM room_invitations WHERE code=? AND member=? AND expires>?',code,key,now).all()).results.length))return fail('This room is locked',403)
   if(!who&&r.members.length>=8)return fail('Room is full')
   if(!who){who={id:key,tag:crypto.randomUUID()};r.members.push(who)}
   who.alias=alias
  }
  if(!who)return fail('You are no longer in this room',403)
  if(op==='packet'){
   if(!who.call||who.call!==b.call||!target?.call||target.call!==b.dest||!who.backup||!target.backup||who.backup.dest!==target.call||target.backup.dest!==who.call||now-who.seen>60000||now-target.seen>60000||r.members.filter(m=>m.call&&now-m.seen<60000).length!==2)return fail('Backup ended',409)
   if(!Number.isSafeInteger(b.seq)||b.seq<1||!Number.isSafeInteger(b.after)||b.after<0||typeof b.body!=='string'||b.body.length>72000||!/^[-A-Za-z0-9+/=]*$/.test(b.body))return fail('Invalid packet')
   if(silence(who)&&b.body)b.body=''
   if(silence(target))return json({packets:[]})
   if(b.body&&((b.audio&&(!who.mic||who.micLocked))||(b.video&&(!who.cam||who.camLocked))))return fail('Check media settings',409)
   if(!await allowed(db,'bridge:'+key,200,60000))return fail('Slow down',429)
   const dest='bridge:'+target.call
   if(b.body)await sql('INSERT OR REPLACE INTO room_signals VALUES(?,?,?,?,?)',code,who.call+':'+(b.seq%5),dest,JSON.stringify({seq:b.seq,body:b.body}),now+5000).run()
   const rows=(await sql('SELECT description FROM room_signals WHERE code=? AND dest=? AND src GLOB ? AND expires>?',code,'bridge:'+who.call,target.call+':*',now).all()).results
   return json({packets:rows.map(x=>JSON.parse(x.description)).filter(x=>x.seq>b.after).sort((a,b)=>a.seq-b.seq)})
  }
  if(op==='invite'){
   if(!admin)return fail('Only the admin can invite people',403)
   const handle=clean(b.handle,40).toLowerCase()
   if(!handle)return fail('Enter a Daybloom username or friend code')
   if(r.share)return fail('Stop screen sharing before adding someone.')
   if(!await allowed(db,'invite:'+key,24,3600000))return fail('Invitation limit reached. Try later.',429)
   const row=await circleFind(db,handle)
   if(!row)return fail('No Daybloom account with this username.')
   const member=row.id
   if(r.members.some(m=>m.id===member))return fail('Already a room member.')
   if(r.bans.some(m=>m.id===member))return fail('Allow this person back before inviting them.')
   await sql('INSERT OR REPLACE INTO room_invitations VALUES(?,?,?,?,?)',code,member,r.title,who.alias,record.expires).run()
   return json({ok:true})
  }
  if(op==='signal'){
   if(!who.call||who.call!==b.call||!target?.call||target.call!==b.dest||typeof b.sdp!=='string'||b.sdp.length>65536||now-target.seen>60000||(b.attempt??0)!==attempt(target))return fail('Call connection changed',409)
   await sql('INSERT OR REPLACE INTO room_signals VALUES(?,?,?,?,?)',code,signalKey(who.call,attempt(target)),target.call,b.sdp,now+180000).run()
   return json({ok:true})
  }
  let write=b.op==='phoneAnswer'||pruned||op!=='poll'||now-who.seen>15000
  if(op==='bye'&&b.client!==who.client)return json({closed:true})
  if(op==='join'||op==='resume'||op==='poll'&&!who.gone){
   if(who.gone||r.departures?.some(x=>x.id===key)){
    delete who.gone;r.departures=(r.departures||[]).filter(x=>x.id!==key);write=true
   }
   if(typeof b.client==='string'&&b.client.length<=40&&who.client!==b.client){who.client=b.client;write=true}
   const away=op==='poll'&&!!b.away
   if(!!who.away!==away){who.away=away;write=true}
  }else if(who.gone&&op!=='bye')return fail('You left the room',403)
  if(op==='poll'&&typeof b.seen==='string'){
   const idx=r.chat.findIndex(msg=>msg.id===b.seen)
   for(const msg of r.chat.slice(0,idx+1)){
    if(msg.tag===who.tag||msg.readers?.includes(who.tag))continue
    msg.readers=[...(msg.readers||[]),who.tag].slice(-32)
    write=true
   }
  }
  if(who.call&&now-who.seen>60000){drop(who);write=true}
  if(write)who.seen=now
  if(op==='bye'||op==='depart'||op==='leave'&&!admin){
   delete who.hand;delete who.reaction;drop(who);delete who.watch;delete who.offer;delete who.answer
   if(admin){r.share='';for(const m of r.members){delete m.watch;delete m.offer;delete m.answer}}
   departed(who,'Left')
   if(admin||op==='bye')who.gone=now
   else r.members=r.members.filter(m=>m!==who)
  }
  else if(op==='workspace'){
   if(n===0&&!await allowed(db,'workspace:'+key,48,60000))return fail('Please pause before updating again.',429)
   r.shared??=[]
   const item=r.shared.find(x=>x.id===b.id)
   if(b.action==='hand')who.hand=!!b.value
   else if(b.action==='reaction'&&['👏','💡','❤️','👍','🎉'].includes(b.value))who.reaction={emoji:b.value,until:now+8000}
   else if(b.action==='add'&&['task','note'].includes(b.kind)&&clean(b.text,1200)&&r.shared.length<40){
    r.shared.push({id:crypto.randomUUID(),by:who.tag,name:who.alias,text:clean(b.text,b.kind==='task'?150:1200),kind:b.kind,version:1})
   }else if(item&&b.action==='toggle'&&item.kind==='task')item.done=!!b.value
   else if(item&&b.action==='edit'&&item.kind==='note'&&clean(b.text,1200)){
    if(item.version!==b.version)return fail('Someone edited this note. Reopen it to see their changes.',409)
    item.text=clean(b.text,1200);item.version++
   }else if(item&&b.action==='remove'&&(admin||item.by===who.tag))r.shared=r.shared.filter(x=>x!==item)
   else return fail('Update unavailable. Rooms hold up to 40 items.')
  }
  else if(op==='board'){
   if(b.clear&&admin)r.board=[]
   else if(Array.isArray(b.points)&&b.points.length>=4&&b.points.length<=800&&b.points.length%2===0&&b.points.every(n=>Number.isInteger(n)&&n>=0&&n<=1000)){
    if(!await allowed(db,'board:'+key,100,60000))return fail('Please pause for a moment.')
    r.board=[...(r.board||[]),{points:b.points,ink:['purple','green','black','red'].includes(b.ink)?b.ink:'black'}].slice(-120)
   }else return fail('Invalid drawing')
  }else if(op==='messageAction'){
   const msg=r.chat.find(m=>m.id===b.seq)
   if(!msg)return fail('Message unavailable')
   const mine=msg.tag===who.tag
   if(b.action==='delete'&&(mine||admin))r.chat=r.chat.filter(m=>m!==msg)
   else if(b.action==='react'){
    const emoji=b.text??'❤️'
    if(!['❤️','👍','😂','😮','😢','🔥','👏','🎉'].includes(emoji))return fail('Invalid reaction')
    const reactions=msg.reactions||Object.fromEntries((msg.hearts||[]).map(t=>[t,'❤️']))
    if(reactions[who.tag]===emoji)delete reactions[who.tag]
    else reactions[who.tag]=emoji
    msg.reactions=Object.fromEntries(Object.entries(reactions).slice(-32))
    msg.hearts=Object.keys(msg.reactions).filter(t=>msg.reactions[t]==='❤️')
   }else if(b.action==='edit'&&mine&&clean(b.text,600)){msg.text=clean(b.text,600);msg.edited=true;msg.readers=[]}
   else return fail('Action unavailable',403)
  }else if(op==='message'){
   const message=clean(b.text,600)
   if(!message&&!upload?.attachment)return fail('Type a message.')
   if(!await allowed(db,'chat:'+key,20,30000))return fail('Too many messages. Pause for a few seconds.',429)
   r.chat.push({id:crypto.randomUUID(),tag:who.tag,name:who.alias,text:message,at:now,host:admin,attachment:upload?.attachment})
   r.chat=r.chat.slice(-60)
  }else if(op==='backup'){
   if(!who.call||who.call!==b.call)return fail('Join the call first')
   if(!b.pub){
    const partner=r.members.find(m=>m.call&&m.call===who.backup?.dest)
    if(partner?.backup?.dest===who.call){
     delete partner.backup
     r.repairs??={};r.repairs[pairKey(partner)]=attempt(partner)+1
    }
    delete who.backup
   }
   else{
    if(!target?.call||target.call!==b.dest||now-target.seen>60000||r.members.filter(m=>m.call&&now-m.seen<60000).length!==2||typeof b.pub!=='string'||!/^B[A-Za-z0-9+/]{86}=$/.test(b.pub))return fail('Backup requires exactly two callers')
    who.backup={dest:b.dest,pub:b.pub,multi:b.multi===true}
   }
  }else if(op==='repair'){
   if(!who.call||who.call!==b.call||!target?.call||target.call!==b.dest||now-target.seen>60000)return fail('Call connection changed',409)
   if(b.attempt===attempt(target)){
    if(n===0&&!await allowed(db,'repair:'+key,40,60000))return fail('Wait a moment before retrying.',429)
    const active=new Set(r.members.map(m=>m.call).filter(Boolean))
    r.repairs=Object.fromEntries(Object.entries(r.repairs||{}).filter(([pair])=>pair.split(':').every(id=>active.has(id))))
    r.repairs[pairKey(target)]=b.attempt+1
   }
  }else if(op==='call'){
   if(!b.value&&b.call!==who.call)return fail('This call has already ended.',409)
   drop(who)
   if(b.value===true)who.call=crypto.randomUUID()
  }else if(op==='media'){
   if(!who.call||b.call!==who.call||!['mic','cam'].includes(b.device))return fail('Join the call first')
   if(b.value&&silence(who))return fail('Listen only during '+silence(who),409)
   if(who[b.device+'Locked']&&b.value)return fail('The admin disabled this device.',403)
   who[b.device]=b.value===true
  }else if(op==='watch'){
   if(admin||!r.share||r.share!==b.share)return fail('Screen share has ended')
   who.watch=crypto.randomUUID();delete who.offer;delete who.answer
  }else if(op==='unwatch'){delete who.watch;delete who.offer;delete who.answer}
  else if(op==='answer'){
   if(!who.watch||who.watch!==b.watch||!who.offer||typeof b.sdp!=='string'||b.sdp.length>18000)return fail('Please reconnect')
   who.answer=b.sdp
  }else if(!['poll','join','resume'].includes(op)){
   if(!admin)return fail('Only the room admin can do that',403)

   if(op==='leave'||op==='close'){
    await db.batch([sql('DELETE FROM study_rooms WHERE code=?',code),sql('DELETE FROM room_invitations WHERE code=?',code),sql('DELETE FROM room_signals WHERE code=?',code)])
    await sql('UPDATE room_files SET expires=0 WHERE path GLOB ?', '/api/files/'+code+'/*').run()
    const closed=json({closed:true});closed.headers.set('X-Room-Cleanup','1');return closed
   }else if(op==='permanent'){r.permanent=true;record.expires=253402300799000}
   else if(upload)r[upload.kind]={id:upload.id}
   else if(op==='remove'&&target){
    r.bans.push({id:target.id,tag:target.tag,alias:target.alias})
    r.members=r.members.filter(m=>m!==target)
   }else if(op==='restore')r.bans=r.bans.filter(m=>m.tag!==b.tag)
   else if(op==='moderate'&&target&&['mic','cam'].includes(b.device)){
    target[b.device+'Locked']=!!b.value
    if(b.value)target[b.device]=false
   }else if(op==='erase')r.chat=r.chat.filter(msg=>msg.id!==b.tag)
   else if(op==='lock'&&!r.share)r.locked=!!b.value
   else if(op==='theme'&&[0,1,2,3,4,5,6,7].includes(b.value)){r.theme=b.value;delete r.cover}
   else if(op==='music'&&[0,1,2,3].includes(b.value)){r.music=b.value;delete r.track}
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
    for(const m of r.members)if(m.backup&&(!m.call||!r.members.some(t=>t.call===m.backup.dest)||r.members.filter(t=>t.call&&now-t.seen<60000).length!==2))delete m.backup
    let out=await sql('UPDATE study_rooms SET revision=revision+1, body=?, expires=? WHERE code=? AND revision=?',JSON.stringify(r),record.expires,code,record.revision).run()
    if(!out.meta.changes)continue
    if(r.direct&&b.op==='phoneAnswer')await callStatus(db,code,r.direct,'answered',now)
    if(op==='message'&&push)await pushChat(push.env,push.ctx,req,r.members.filter(m=>m.id!==key&&!m.gone).map(m=>m.id),'room-'+code)
    if(['backup','bye','leave','depart','remove','call'].includes(op))await sql("DELETE FROM room_signals WHERE code=? AND dest GLOB 'bridge:*'",code).run()
  }
  if(['leave','depart','bye'].includes(op))return json({closed:true})
  if(op==='join')await sql('DELETE FROM room_invitations WHERE code=? AND member=?',code,key).run()
  let signals=[]
  const attempts={}
  if(who.call){
   const incoming=(await sql('SELECT src,description FROM room_signals WHERE code=? AND dest=? AND expires>?',code,who.call,now).all()).results
   for(const m of r.members)if(m.call&&m!==who){
    const round=attempt(m)
    attempts[m.call]=round
    const signal=incoming.find(x=>x.src===signalKey(m.call,round))
    if(signal)signals.push({src:m.call,description:signal.description})
   }
  }
  const host=r.members.find(m=>m.id===r.host)
  return json({code,game:r.game,gameStep:match?.step,admin,direct:r.direct||'',shared:r.shared||[],access:r.listed?'Public':r.secret?'Password':'Private',permanent:!!r.permanent,board:r.board||[],signals,attempts,chat:r.chat,bans:admin?r.bans.map(m=>({tag:m.tag,alias:m.alias})):[],me:who.tag,now,expires:record.expires,title:r.direct?r.members.find(m=>m.id!==key).alias:r.title,cover:r.cover,track:r.track,theme:r.theme,music:r.music,end:r.end,mins:r.mins,locked:r.locked,share:host&&now-host.seen<60000?r.share:'',
   multiFrame:!!who.call&&r.members.some(m=>m.call&&m.backup?.dest===who.call&&m.backup?.multi),
   backup:who.backup?.pub,peerKey:r.members.find(m=>m.call&&m.backup?.dest===who.call&&m.backup)?.backup?.pub,
   departures:(r.departures||[]).filter(x=>now-x.at<300000).map(({alias,at,reason})=>({alias,at,reason})),
   members:r.members.filter(m=>!m.gone).map(m=>({tag:m.tag,alias:m.alias,hand:!!m.hand,reaction:m.reaction?.until>now?m.reaction.emoji:'',call:now-m.seen<60000?m.call:null,silenced:silence(m),mic:!silence(m)&&!!m.mic,cam:!silence(m)&&!!m.cam,micLocked:!!m.micLocked,camLocked:!!m.camLocked,host:m===host,active:!m.away&&now-m.seen<45000,...admin||m===who?{watch:m.watch,answer:admin?m.answer:undefined,offer:m===who?m.offer:undefined}:{}}))})
 }
 return fail('Room busy. Please retry.',409)
}
