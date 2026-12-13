export default {
 async fetch(req,env){
  const u=new URL(req.url)
  const owner=req.headers.get('oai-authenticated-user-id')
  const key=owner?await fingerprint(owner):''
  if(u.pathname.startsWith('/api/')){
    if(!owner||req.headers.get('X-Daybloom')!==key)return fail('Sign in again',401)
    if(req.method==='POST'&&(req.headers.get('content-type')!=='application/json'||(req.headers.has('origin')&&req.headers.get('origin')!==u.origin)))return fail('Forbidden',403)
    if(u.pathname==='/api/room')return rooms(req,env.DB,key)
    if(u.pathname!=='/api/data')return fail('Not found',404)
    const db=env.DB
    if(req.method==='POST'){
      if(req.headers.get('content-type')!=='application/json'||(req.headers.has('origin')&&req.headers.get('origin')!==u.origin))return new Response('Forbidden',{status:403})
      const rows=await req.json()
      if(!Array.isArray(rows)||!rows.length||rows.length>100||rows.some(r=>!r||!/^[-a-zA-Z0-9_]{1,100}$/.test(r.id)||JSON.stringify(r).length>60000))return new Response('Invalid records',{status:400})
      await db.batch(rows.map(r=>r.del?db.prepare('DELETE FROM records WHERE owner=? AND id=?').bind(owner,r.id):db.prepare('INSERT OR REPLACE INTO records(owner,id,body) VALUES(?,?,?)').bind(owner,r.id,JSON.stringify(r))))
    }else if(req.method!=='GET')return new Response('',{status:405})
    const rows=await db.prepare('SELECT body FROM records WHERE owner=?').bind(owner).all()
    return Response.json(rows.results.map(r=>JSON.parse(r.body)),{headers:{'Cache-Control':'no-store'}})
  }
  return new Response(HTML.replace('/*ACCOUNT*/',JSON.stringify(key)),{headers:{'content-type':'text/html;charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
 }
}
