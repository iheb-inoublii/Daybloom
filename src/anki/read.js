importScripts('/anki/sql-wasm.js','/anki/fzstd.js')
async function readPackage(file){
 const bytes=await file.arrayBuffer(),dv=new DataView(bytes),u=i=>dv.getUint16(i,true),w=i=>dv.getUint32(i,true)
 let end=bytes.byteLength-22
 while(end>=0&&w(end)!==0x06054b50)end--
 if(end<0)throw Error('Invalid Anki package.')
 let offset=w(end+16),entry
 for(let i=0;i<u(end+10);i++){
 if(w(offset)!==0x02014b50)throw Error('Invalid archive directory.')
 const name=new TextDecoder().decode(new Uint8Array(bytes,offset+46,u(offset+28)))
 if(['collection.anki2','collection.anki21','collection.anki21b'].includes(name)&&(!entry||name.length>entry.name.length))entry={name,method:u(offset+10),len:w(offset+20),loc:w(offset+42)}
 offset+=46+u(offset+28)+u(offset+30)+u(offset+32)
 }
 if(!entry)throw Error('No Anki database found.')
 const {loc,len,method,name}=entry,start=loc+30+u(loc+26)+u(loc+28)
 let stream=file.slice(start,start+len).stream()
 if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
 const chunks=[],reader=stream.getReader()
 let total=0
 const append=b=>{total+=b.byteLength;if(total>48000000)throw Error('Database exceeds 48 MB. Export a smaller deck.');chunks.push(b)}
 const decoder=name.endsWith('21b')?new fzstd.Decompress(append):null
 for(;;){
 const {done,value}=await reader.read()
 if(decoder)decoder.push(value||new Uint8Array(),done)
 else if(!done)append(value)
 if(done)break
 }
 const SQL=await initSqlJs({locateFile:f=>'/anki/'+f})
 const db=new SQL.Database(new Uint8Array(await new Blob(chunks).arrayBuffer()))
 try{
 db.run('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;')
 const rows=db.exec('SELECT flds FROM notes ORDER BY id LIMIT 2001')[0]?.values||[]
 return rows.map(([v])=>String(v).split('\x1f'))
 }finally{db.close()}
}
onmessage=async e=>{try{postMessage({rows:await readPackage(e.data)})}catch(err){postMessage({error:err.message})}}
