export default {
 async fetch(req,env,ctx){
  const u=new URL(req.url)
  if(u.pathname==='/api/calendar.ics'&&req.method==='GET')return calendarFeed3(env.DB,u)
  if(u.pathname==='/api/focus-check'&&req.method==='GET'){
   const token=u.searchParams.get('key')||''
   const row=/^[a-f0-9]{64}$/.test(token)?(await env.DB.prepare(
    "SELECT r.body FROM focus_links f LEFT JOIN records r ON r.owner=f.owner AND r.id='timer' WHERE f.digest=?"
   ).bind(await fingerprint(token)).all()).results[0]:null
   const t=JSON.parse(row?.body||'{}')
   const active=t.kind==='timer'&&t.mode==='Focus'&&Number.isFinite(t.end)&&t.end>Date.now()
   return new Response(!row?'DISCONNECTED':active?'FOCUS':'FREE',{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
  }
  if(u.pathname==='/api/vacancies'&&req.method==='GET'){
   const feed=await jobFeed()
   return Response.json(feed,{headers:{'Cache-Control':feed.failed.length||feed.stale?'no-store':'public, max-age=60','X-Content-Type-Options':'nosniff'}})
  }
  if(u.pathname==='/spotify-callback'){
   const nonce=crypto.randomUUID().replaceAll('-','')
   return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Daybloom · Spotify</title><p>Return to your Daybloom tab to finish connecting Spotify. You can close this window.</p><script nonce="${nonce}">
   const p=new URLSearchParams(location.search),value={state:p.get('state'),code:p.get('code')}
   history.replaceState(null,'',location.pathname)
   if(value.state&&/^[A-Za-z0-9_-]{32}$/.test(value.state)){
    if(window.opener)window.opener.postMessage(value,location.origin)
    if(typeof BroadcastChannel==='function'){const c=new BroadcastChannel('dbSpotify'+value.state);c.postMessage(value);c.close()}
    setTimeout(()=>window.close(),400)
   }
   </script>`,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; frame-ancestors 'none'"}})
  }
  if(u.pathname==='/favicon.ico' && (req.method==='GET'||req.method==='HEAD')){
   return new Response(req.method==='HEAD'?null:Uint8Array.from(atob(FAVICON),c=>c.charCodeAt(0)),{
    headers:{'Content-Type':'image/x-icon','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}
   })
  }
  const asset=servePlus(u.pathname);if(asset)return asset
  if(u.pathname==='/api/wake'&&req.method==='GET')return wakeAlerts(req,env)
  let owner=req.headers.get('oai-authenticated-user-id')
  if(u.pathname.startsWith('/api/')){
    const upload=u.pathname.startsWith('/api/files/')
    if(!['GET','POST'].includes(req.method))return fail('Method not allowed',405)
    if(req.method==='POST'&&(req.headers.get('content-type')!==(upload?'application/octet-stream':'application/json')||(req.headers.has('origin')&&req.headers.get('origin')!==u.origin)))return fail('Forbidden',403)
    if(+(req.headers.get('content-length')||0)>(upload?15000000:2000000))return fail('Request too large',413)
    if(u.pathname==='/api/voice-decline'&&req.method==='POST')return declineVoice(req,env.DB)
    if(u.pathname==='/api/delivered'&&req.method==='POST')return acknowledgeDelivery(req,env.DB)
    if(u.pathname.startsWith('/api/profile/'))return profileAPI(req,env,u.pathname)
    if(req.headers.has('X-Bloom-ID'))owner=await profileOwner(req,env.DB,u)
    const key=owner?await fingerprint(owner):''
    if(!owner||req.headers.get('X-Daybloom')!==key)return fail('Sign in again',401)
    const master=await hubAccess(env.DB,key)
    if(master.blocked)return fail('Account suspended',403)
    if(u.pathname==='/api/dashboard')return hubControl(req,env,master.admin,key,owner)
    if(u.pathname==='/api/headlines')return morningFeeds(req)
    if(u.pathname.startsWith('/api/recovery/'))return recoveryAPI(req,env,owner,u.pathname)
    if(u.pathname==='/api/community')return community(req,env,owner,key)
    if(u.pathname.startsWith('/api/files/books/'))return bookApi(env,key,{id:u.pathname.slice(17)},req)
    if(upload)return u.pathname.includes('/message/')?messageFile(req,env,key,u.pathname,ctx):roomFile(req,env,key,u.pathname)
    if(u.pathname==='/api/friends'||u.pathname.startsWith('/api/friends/'))return friendsApi(req,env.DB,owner,key,u.pathname,env,ctx)
    if(u.pathname==='/api/room'){
     const res=await rooms(req,env.DB,key,null,{env,ctx})
     if(res.ok&&req.method==='POST'&&res.headers.get('X-Room-Cleanup'))await cleanFiles(env).catch(()=>{})
     return res
    }
    if(u.pathname!=='/api/data')return fail('Not found',404)
    const db=env.DB
    const since=req.headers.get('X-Record-Cursor')
    const cursor=since!==null&&/^\d{1,15}$/.test(since)?Number(since):null
    if(req.method==='POST'){
      let rows
      try{rows=await req.json()}catch{return fail('Invalid request')}
      if(!Array.isArray(rows)||!rows.length||rows.length>100||rows.some(r=>!r||typeof r.id!=='string'||['__proto__','constructor','prototype'].includes(r.id)||!/^[-a-zA-Z0-9_]{1,100}$/.test(r.id)||JSON.stringify(r).length>60000))return new Response('Invalid records',{status:400})
      // Keep only the newest change for each ID, including a tombstone after deletion.
      const mark=db.prepare("INSERT OR REPLACE INTO beta_changes(owner,id) SELECT ?,value FROM json_each(?)").bind(owner,JSON.stringify([...new Set(rows.map(x=>x.id))]))
      await db.batch([mark,...rows.map(r=>r.del?db.prepare('DELETE FROM records WHERE owner=? AND id=?').bind(owner,r.id):db.prepare('INSERT OR REPLACE INTO records(owner,id,body) VALUES(?,?,?)').bind(owner,r.id,JSON.stringify(r))),...rows.filter(r=>r.del||r.kind==='memoPassage'||r.kind==='reviewAlarm'||r.kind==='timer'||r.kind==='reminder').map(r=>alertQuery(db,key,r))])
    }else if(req.method!=='GET')return new Response('',{status:405})
    // Read the watermark first. Concurrent updates above it are included next time.
    const last=(await db.prepare('SELECT MAX(seq) AS seq FROM beta_changes WHERE owner=?').bind(owner).all()).results[0]?.seq||0
    const delta=cursor!==null&&cursor<=last
    const full=async()=> (await db.prepare('SELECT body FROM records WHERE owner=?').bind(owner).all()).results.map(r=>JSON.parse(r.body))
    const records=!delta?await full():cursor===last?[]:
     (await db.prepare('SELECT c.id,r.body FROM beta_changes c LEFT JOIN records r ON r.owner=c.owner AND r.id=c.id WHERE c.owner=? AND c.seq>? AND c.seq<=? ORDER BY c.seq').bind(owner,cursor,last).all()).results.map(r=>r.body?JSON.parse(r.body):{id:r.id,del:true})
    let backupFailed=false
    if(req.method==='POST')await backup(env,key,delta?full:records).catch(()=>{backupFailed=true})
    if(req.headers.get('X-Active')==='1')await hubVisit(db,key)
    return Response.json(records,{headers:{'Cache-Control':'private, no-store','X-Dashboard':master.admin?'1':'0','X-Record-Cursor':String(last),'X-Records':delta?'changes':'full','X-Backup':backupFailed?'failed':'ok'}})
  }
  const nonce=crypto.randomUUID().replaceAll('-','')
  const offline=u.pathname==='/offline-shell'
  const key=owner&&!offline?await fingerprint(owner):''
  return new Response(HTML.replace('<script>', '<script nonce="'+nonce+'">').replace('/*ACCOUNT*/',JSON.stringify(key)).replace('/*MAIL*/',String(mailReady(env))),{headers:{...(offline?{'X-Daybloom-Shell':'1'}:{}),'content-type':'text/html;charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',"Content-Security-Policy":"default-src 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com https://sdk.scdn.co; connect-src 'self' https://gifsnap.com https://api.giphy.com https://openrouter.ai https://en.wiktionary.org https://api.mymemory.translated.net https://de.wikisource.org https://fr.wikisource.org https://ar.wikisource.org https://raw.githubusercontent.com https://boards-api.greenhouse.io https://www.arbeitnow.com https://fonts.gstatic.com https://accounts.spotify.com https://api.spotify.com; worker-src 'self' blob:; script-src 'self' https://www.youtube.com/iframe_api https://www.youtube.com/s/player/ https://sdk.scdn.co 'nonce-"+nonce+"'; style-src 'self' 'unsafe-inline'; font-src data:; img-src 'self' https://media.gifsnap.com https://media.giphy.com https://media0.giphy.com https://media1.giphy.com https://media2.giphy.com https://media3.giphy.com https://media4.giphy.com https://media5.giphy.com https://ichef.bbci.co.uk https://i.guim.co.uk https://cdn.arstechnica.net https://blogger.googleusercontent.com data: blob: https://fonts.gstatic.com https://raw.githubusercontent.com https://i.scdn.co; media-src 'self' blob: https://streaming.hotmixradio.com https://live.radioart.com https://icecast.radiofrance.fr https://stream.laut.fm https://*.stream.laut.fm https://streams.ilovemusic.de https://*.radiohost.de; base-uri 'none'; frame-ancestors 'self'; form-action 'self'; object-src 'none'"}})
 }
}
