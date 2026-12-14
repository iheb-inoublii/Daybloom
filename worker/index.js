export default {
 async fetch(req,env){
  const u=new URL(req.url)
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
    if(u.pathname.startsWith('/api/profile/'))return profileAPI(req,env,u.pathname)
    if(req.headers.has('X-Bloom-ID'))owner=await profileOwner(req,env.DB,u)
    const key=owner?await fingerprint(owner):''
    if(!owner||req.headers.get('X-Daybloom')!==key)return fail('Sign in again',401)
    if(u.pathname.startsWith('/api/recovery/'))return recoveryAPI(req,env,owner,u.pathname)
    if(u.pathname==='/api/community')return community(req,env,owner,key)
    if(upload)return u.pathname.includes('/message/')?messageFile(req,env,key,u.pathname):roomFile(req,env,key,u.pathname)
    if(u.pathname==='/api/friends'||u.pathname.startsWith('/api/friends/'))return friendsApi(req,env.DB,owner,key,u.pathname,env)
    if(u.pathname==='/api/room'){
     const res=await rooms(req,env.DB,key)
     if(res.ok&&req.method==='POST'&&res.headers.get('X-Room-Cleanup'))await cleanFiles(env).catch(()=>{})
     return res
    }
    if(u.pathname!=='/api/data')return fail('Not found',404)
    const db=env.DB
    if(req.method==='POST'){
      let rows
      try{rows=await req.json()}catch{return fail('Invalid request')}
      if(!Array.isArray(rows)||!rows.length||rows.length>100||rows.some(r=>!r||!/^[-a-zA-Z0-9_]{1,100}$/.test(r.id)||JSON.stringify(r).length>60000))return new Response('Invalid records',{status:400})
      await db.batch([...rows.map(r=>r.del?db.prepare('DELETE FROM records WHERE owner=? AND id=?').bind(owner,r.id):db.prepare('INSERT OR REPLACE INTO records(owner,id,body) VALUES(?,?,?)').bind(owner,r.id,JSON.stringify(r))),...rows.filter(r=>r.del||r.kind==='reviewAlarm'||r.kind==='timer'||r.kind==='reminder').map(r=>alertQuery(db,key,r))])
    }else if(req.method!=='GET')return new Response('',{status:405})
    const rows=await db.prepare('SELECT body FROM records WHERE owner=?').bind(owner).all()
    const records=rows.results.map(r=>JSON.parse(r.body))
    if(req.method==='POST')await backup(env,key,records).catch(()=>{})
    return Response.json(records,{headers:{'Cache-Control':'no-store'}})
  }
  const nonce=crypto.randomUUID().replaceAll('-','')
  const offline=u.pathname==='/offline-shell'
  const key=owner&&!offline?await fingerprint(owner):''
  return new Response(HTML.replace('<script>', '<script nonce="'+nonce+'">').replace('/*ACCOUNT*/',JSON.stringify(key)).replace('/*MAIL*/',String(mailReady(env))),{headers:{...(offline?{'X-Daybloom-Shell':'1'}:{}),'content-type':'text/html;charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',"Content-Security-Policy":"default-src 'self'; frame-src https://open.spotify.com; connect-src 'self'; worker-src 'self' blob:; script-src 'self' 'nonce-"+nonce+"'; style-src 'self' 'unsafe-inline'; font-src data:; img-src 'self' data: blob: https://raw.githubusercontent.com; media-src 'self' blob:; base-uri 'none'; form-action 'self'; object-src 'none'"}})
 }
}
