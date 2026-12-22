async function calendarFeed3(db,url){
 const token=url.searchParams.get('key')
 if(!/^[a-f0-9]{64}$/.test(token||''))return fail('Invalid link',404)
 const owner=(await db.prepare("SELECT owner FROM calendar_links WHERE digest=?").bind(await fingerprint(token)).all()).results[0]?.owner
 if(!owner)return fail('Invalid link',404)
 const rows=(await db.prepare("SELECT body FROM records WHERE owner=? AND json_extract(body,'$.kind') IN ('task','job','reminder','subject')").bind(owner).all()).results
 const clean=s=>String(s||'').replace(/[\\,;]/g,c=>'\\'+c).replace(/[\r\n]/g,' ')
 const events=[],stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 function event(id,label,date,min){
  if(!/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(date||''))return
  const timed=date.includes('T')
  events.push('BEGIN:VEVENT','UID:'+clean(id)+'@daybloom','DTSTAMP:'+stamp,'SUMMARY:'+clean(label),
   'DTSTART'+(timed?'':';VALUE=DATE')+':'+date.replace(/[-:]/g,'')+(timed?'00':''),
   'DURATION:'+(timed?'PT'+Math.min(1440,Math.max(1,Math.floor(+min||15)))+'M':'P1D'),'END:VEVENT')
 }
 for(const r of rows){
  const t=JSON.parse(r.body)
  if(t.done)continue
  if(t.kind==='task'){
   event(t.id,t.name,t.date+(t.time?'T'+t.time:''),t.min)
   if(t.deadline&&t.deadline!==t.date)event(t.id+'-due','Due · '+t.name,t.deadline)
  }
  if(t.kind==='job'&&!['Accepted','Closed'].includes(t.stage)){
   event(t.id+'-due','Application due · '+t.company,t.deadline)
   event(t.id+'-follow',t.stage+' · '+t.company,t.follow)
  }
  if(t.kind==='subject')event(t.id,'Exam · '+t.name,t.exam)
  if(t.kind==='reminder'&&!t.task&&!t.id.startsWith('job_'))event(t.id,t.name,t.when)
 }
 return new Response(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daybloom//EN','X-WR-CALNAME:Daybloom',...events,'END:VCALENDAR',''].join('\r\n'),{headers:{'Content-Type':'text/calendar; charset=utf-8','Cache-Control':'private, no-store'}})
}
async function deleteProfile3(env,owner,key,uid,b){
 const db=env.DB,sql=(q,...args)=>db.prepare(q).bind(...args)
 if(!uid||b.confirm!=='DELETE'||!await allowed(db,'close:'+key,4,300000))return fail('Cannot delete this account right now.',403)
 const user=(await sql('SELECT handle,email FROM bloom_profiles WHERE uid=? AND verifier=?',uid,await fingerprint('daybloom-key-v1:'+b.proof)).all()).results[0]
 if(!user)return fail('Check your password.',403)
 const backups=(await sql('SELECT day FROM activity_copies WHERE owner=?',key).all()).results
 for(const x of (await sql('SELECT id FROM library_books WHERE owner=?',key).all()).results)await env.BUCKET.delete('books/'+x.id)
 for(const x of backups)await env.BUCKET.delete('backup/'+key+'/'+x.day)
 await db.batch([
 sql('DELETE FROM library_grants WHERE book IN (SELECT id FROM library_books WHERE owner=?) OR thread IN (SELECT thread FROM circle_edges WHERE a=? OR b=?)',key,key,key),sql('DELETE FROM library_books WHERE owner=?',key),
 sql('DELETE FROM records WHERE owner=?',owner),sql('DELETE FROM beta_changes WHERE owner=?',owner),sql('DELETE FROM beta_feedback WHERE member=?',key),sql('DELETE FROM calendar_links WHERE owner=?',owner),sql('DELETE FROM focus_links WHERE owner=?',owner),
 ...['activity_copies','member_cards','web_devices','web_alerts','voice_devices','message_devices','chat_giphy_keys'].map(t=>sql('DELETE FROM '+t+' WHERE owner=?',key)),
 sql('DELETE FROM devices WHERE account=?',uid),sql('DELETE FROM circle_people WHERE id=?',key),
 sql('DELETE FROM circle_edges WHERE a=? OR b=?',key,key),sql('DELETE FROM chat_members WHERE member=?',key),
 sql('DELETE FROM circle_typing WHERE sender=?',key),sql('DELETE FROM room_invitations WHERE member=? OR sender=?',key,key),
 sql('DELETE FROM room_signals WHERE src=? OR dest=?',key,key),
 sql('DELETE FROM email_codes WHERE address=? OR subject=?',user.email||null,uid),
 sql('DELETE FROM bloom_profiles WHERE uid=?',uid)])
 return json({deleted:true})
}
