async function hubAccess(db,key){
 const x=(await db.prepare('SELECT (SELECT member FROM hub_owner WHERE slot=1) AS boss,(SELECT until_ms FROM hub_blocks WHERE member=?) AS until_ms').bind(key).all()).results[0]
 return {admin:x.boss===key,blocked:x.until_ms>Date.now()}
}
async function hubVisit(db,key){
 await db.prepare('INSERT INTO hub_visits VALUES(?,?,?) ON CONFLICT(day,member) DO UPDATE SET seen=excluded.seen WHERE seen<excluded.seen-30000').bind(new Date().toISOString().slice(0,10),key,Date.now()).run()
}
async function hubControl(req,env,admin,key,owner){
 if(req.method!=='POST')return fail('POST required',405)
 const b=await req.json().catch(()=>null),now=Date.now(),db=env.DB
 const sql=(q,...args)=>db.prepare(q).bind(...args),rows=async(...a)=>(await sql(...a).all()).results
 if(b?.op==='claim'&&!owner.startsWith('bloom:')&&req.headers.get('oai-authenticated-user-id')===owner&&typeof b.code==='string'&&await fingerprint(b.code)==='73c52c9e8ed50470f159a8fcc34a9d082bfed4c00a1c974cecefcedf499c8b4f'){
  await sql('INSERT OR IGNORE INTO hub_owner VALUES(1,?)',key).run()
  if((await hubAccess(db,key)).admin)return json({ok:true})
 }
 if(b?.op==='feedback'){
  if(typeof b.comment!=='string'||!b.comment.trim()||b.comment.length>900||!['Suggestion','Bug','Safety report'].includes(b.category))return fail('Invalid report')
  if(!await allowed(db,'feedback:'+key,6,3600000))return fail('Try again later',429)
  await sql('INSERT INTO beta_feedback VALUES(?,?,?,?,?)',crypto.randomUUID(),key,now,b.category,b.comment.trim()).run()
  return json({ok:true})
 }
 if(!admin||!b)return fail('Owner only',403)
 if(b.op==='resolveReport'&&typeof b.id==='string'){
  await sql('DELETE FROM user_reports WHERE id=?',b.id).run()
  return json({ok:true})
 }
 if(b.op==='resolve'&&typeof b.id==='string'){
  await sql('DELETE FROM beta_feedback WHERE id=?',b.id).run()
  return json({ok:true})
 }
 if(b.op==='block'){
  if(!/^[a-f0-9]{64}$/.test(b.target)||b.target===key||![0,1,7,-1].includes(b.days))return fail('Invalid change')
  await sql('INSERT OR REPLACE INTO hub_blocks VALUES(?,?)',b.target,b.days===-1?8640000000000000:b.days?now+86400000*b.days:0).run()
  return json({ok:true})
 }
 if(b.op==='files'){
  try{
   const r=await env.BUCKET.list({limit:500,cursor:b.cursor||undefined})
   return json({bytes:r.objects.reduce((a,x)=>a+x.size,0),count:r.objects.length,next:r.truncated?r.cursor:null})
  }catch{return json({unavailable:true})}
 }
 if(b.op==='backup'){
  if(!env.BUCKET||!Number.isSafeInteger(b.after)||b.after<0||!/^\d{13}$/.test(b.run))return fail('Invalid snapshot')
  const data=await rows('SELECT rowid,owner,id,body FROM records WHERE rowid>? ORDER BY rowid LIMIT 20',b.after)
  const path='admin-snapshots/'+b.run+'/'
  if(data.length)await env.BUCKET.put(path+b.after+'.json',JSON.stringify(data))
  if(data.length<20)await env.BUCKET.put(path+'complete.json',JSON.stringify({at:now,table:'records'}))
  return json({next:data.length===20?data.at(-1).rowid:0})
 }
 if(b.op!=='stats')return fail('Unknown request')
 const result=await sql('SELECT handle,uid,created FROM bloom_profiles').all()
 const accounts=await Promise.all(result.results.map(async x=>({name:'@'+x.handle,key:await fingerprint('bloom:'+x.uid),created:x.created})))
 for(const x of await rows("SELECT owner,json_extract(body,'$.name') AS name FROM records WHERE id='prefs' AND owner NOT LIKE 'bloom:%'")){
  const hash=await fingerprint(x.owner)
  accounts.push({key:hash,name:String(x.name||'Member').slice(0,36)+' · ChatGPT',created:null})
 }
 const visits=await rows("SELECT * FROM hub_visits WHERE day>=date('now','-60 days')"),blocks=await rows('SELECT * FROM hub_blocks WHERE until_ms>?',now)
 const accountsByKey=new Map(accounts.map(x=>[x.key,x]))
 for(const x of accounts){x.until=0;x.days=[];x.seen=0}
 for(const b of blocks){const x=accountsByKey.get(b.member);if(x)x.until=b.until_ms}
 for(const visit of visits){
  const x=accountsByKey.get(visit.member)
  if(x){x.days.push(visit.day);x.seen=Math.max(x.seen,visit.seen)}
 }
 const rooms=await rows("SELECT json_extract(body,'$.title') AS title, (SELECT count(*) FROM json_each(study_rooms.body,'$.members') WHERE json_extract(value,'$.gone') IS NULL AND json_extract(value,'$.seen')>?) AS n FROM study_rooms WHERE expires>? AND json_extract(body,'$.direct') IS NULL AND json_extract(body,'$.game') IS NULL",now-90000,now)
 const games=await rows("SELECT json_extract(body,'$.game') AS game,json_array_length(body,'$.players') AS n FROM game_rooms WHERE expires>?",now)
 const copies=await rows('SELECT COUNT(*) AS n,MAX(day) AS last FROM activity_copies')
 let last=null
 try{const r=await env.BUCKET.list({prefix:'admin-snapshots/',limit:1000});last=r.objects.filter(x=>x.key.endsWith('/complete.json')).at(-1)?.uploaded}catch{}
 const feedback=await rows('SELECT * FROM beta_feedback ORDER BY created DESC LIMIT 30')
 const reports=await rows("SELECT id,subject AS member,details AS comment,created,'User report' AS category FROM user_reports ORDER BY created DESC LIMIT 30")
 return json({gemma:await deOverview(db,now),accounts,feedback,reports,now,rooms:rooms.filter(x=>x.n),games,bytes:result.meta?.size_after||null,copies:copies[0],last})
}

let hubCache,hubLoading
async function hubFeeds(){
 if(hubCache&&Date.now()-hubCache.time<900000)return json(hubCache)
 if(!hubLoading)hubLoading=hubRead().finally(()=>hubLoading=null)
 return json(await hubLoading)
}
function hubBrief(raw,title){
 const entities={lt:'<',gt:'>',nbsp:' ',quot:'"',apos:"'",rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—',amp:'&',hellip:'…'}
 const text=raw.slice(0,12000).replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(m,k)=>{
  if(k[0]!=='#')return entities[k.toLowerCase()]??m
  const n=Number(k.slice(1).replace(/^x/i,'0x'))
  return n>0&&n<=0x10ffff?String.fromCodePoint(n):''
 }).replace(/<\/(?:p|li|div)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ')
 const parts=text.split(/\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>x.length>20&&x!==title&&!/^(?:•|continue reading|read more|sign up|follow our)/i.test(x))
 let brief=parts[0]||''
 if(brief.length<90&&parts[1]&&parts[1].length+brief.length<300)brief+=' '+parts[1]
 if(brief.length<=300)return brief
 const cut=brief.slice(0,298),stop=cut.search(/[.!?](?=\s[^.!?]*$)/)
 return stop>=90?cut.slice(0,stop+1):cut.replace(/\s+\S*$/,'')+'…'
}
async function hubRead(){
 const feeds=[
 ['Cybersecurity','The Hacker News','https://feeds.feedburner.com/TheHackersNews'],
 ['Cybersecurity','BleepingComputer','https://www.bleepingcomputer.com/feed/'],
 ['Business','BBC News','https://feeds.bbci.co.uk/news/business/rss.xml'],
 ['Science','BBC News','https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'],
 ['Sport','BBC Sport','https://feeds.bbci.co.uk/sport/rss.xml'],
 ['World','BBC News','https://feeds.bbci.co.uk/news/world/rss.xml'],
 ['IT','BBC News','https://feeds.bbci.co.uk/news/technology/rss.xml'],
 ['World','The Guardian','https://www.theguardian.com/world/rss'],
 ['IT','The Guardian','https://www.theguardian.com/technology/rss'],
 ['IT','Ars Technica','https://feeds.arstechnica.com/arstechnica/index']]
 const articles=(await Promise.all(feeds.map(async([topic,source,url])=>{
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(7000),headers:{Accept:'application/rss+xml, application/xml, text/xml'}})
   if(!r.ok)return []
   return (await r.text()).split(/<item(?:\s[^>]*)?>/i).slice(1,21).flatMap(s=>{
    const field=t=>(s.split('<'+t+'>')[1]?.split('</'+t+'>')[0]||'').replace(/<!\[CDATA\[|\]\]>/g,'').trim().replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
    const title=field('title').trim(),link=field('link').split('#')[0],at=Date.parse(field('pubDate'))
    const brief=hubBrief(field('description'),title)||hubBrief(field('content:encoded'),title)
    return title&&/^https:\/\/(?:www\.)?(?:bbc\.com|bbc\.co\.uk|theguardian\.com|arstechnica\.com|thehackernews\.com|bleepingcomputer\.com)\//i.test(link)&&at?[{title,link,at,source,topic,brief,image:morningImage(s)}]:[]
   })
  }catch{return []}
 }))).flat().sort((a,b)=>b.at-a.at)
 if(articles.length)hubCache={articles,time:Date.now()}
 return hubCache||{articles:[],time:0}
}
