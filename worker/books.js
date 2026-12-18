// A grant follows a specific active friendship. Reading records stay in the personal store.
async function bookApi(env,key,b,req){
 const sql=(q,...args)=>env.DB.prepare(q).bind(...args),rows=async(...args)=>(await sql(...args).all()).results
 const access=" FROM library_books l JOIN library_grants g ON g.book=l.id JOIN circle_edges e ON e.thread=g.thread WHERE e.state='active' AND ((e.a=l.owner AND e.b=?) OR (e.b=l.owner AND e.a=?))"
 if(b.op==='bookList'){
  const own=await rows('SELECT id,title,author,genre,created FROM library_books WHERE owner=?',key)
  const grants=await rows('SELECT book,thread FROM library_grants JOIN library_books ON id=book WHERE owner=?',key)
  const shared=await rows('SELECT l.id,l.title,l.author,l.genre,l.created,(SELECT label FROM circle_people WHERE id=l.owner) AS sender'+access,key,key)
  return json([...own.map(x=>({...x,own:true,grants:grants.filter(g=>g.book===x.id).map(g=>g.thread)})),...shared])
 }
 const id=b.id
 if(typeof id!=='string'||!/^([a-f0-9]{8}-[a-f0-9-]{27})$/.test(id))return fail('Invalid book.')
 const path='books/'+id
 if(req?.method==='POST'){
  if(!env.BUCKET)return fail('Storage unavailable.',503)
  const buf=new Uint8Array(await req.arrayBuffer()),n=buf.indexOf(10)
  if(n<1||n>2048||buf.length>12600000||new TextDecoder().decode(buf.slice(n+1,n+6))!=='%PDF-')return fail('Choose a PDF up to 12 MB.')
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('')
  if(digest!==req.headers.get('X-File-Hash'))return fail('Incomplete upload.')
  let meta
  try{meta=JSON.parse(new TextDecoder().decode(buf.slice(0,n)))}catch{}
  if(!meta?.title||![meta.title,meta.author,meta.genre].every(v=>typeof v==='string'&&v.length<=120))return fail('Check book details.')
  const result=await sql('INSERT OR IGNORE INTO library_books SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM library_books WHERE owner=?)<100',id,key,meta.title,meta.author,meta.genre,Date.now(),key).run()
  if(!result.meta.changes)return fail('Library full or duplicate upload.',409)
  try{await env.BUCKET.put(path,buf.slice(n+1))}catch{await sql('DELETE FROM library_books WHERE id=?',id).run();return fail('Could not store PDF.',503)}
  return json({ok:true})
 }
 const own=(await rows('SELECT id FROM library_books WHERE owner=? AND id=?',key,id)).length
 if(req?.method==='GET'){
  if(!own&&!(await rows('SELECT l.id'+access+' AND l.id=?',key,key,id)).length)return fail('Book unavailable.',403)
  const obj=await env.BUCKET.get(path)
  if(!obj)return fail('Book missing.',404)
  return new Response(obj.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'"}})
 }
 if(!own)return fail('Only the owner can manage this PDF.',403)
 if(b.op==='bookDelete'){
  await env.BUCKET.delete(path)
  await env.DB.batch([sql('DELETE FROM library_grants WHERE book=?',id),sql('DELETE FROM library_books WHERE id=?',id)])
 }else if(b.op==='bookGrant'&&typeof b.thread==='string'){
  if(b.share===true){
   if(b.permission!==true||!(await rows("SELECT thread FROM circle_edges WHERE thread=? AND state='active' AND (a=? OR b=?)",b.thread,key,key)).length)return fail('Select a friend and confirm sharing rights.',403)
   await sql('INSERT OR IGNORE INTO library_grants VALUES(?,?)',id,b.thread).run()
  }else await sql('DELETE FROM library_grants WHERE book=? AND thread=?',id,b.thread).run()
 }else return fail('Invalid request.')
 return json({ok:true})
}
