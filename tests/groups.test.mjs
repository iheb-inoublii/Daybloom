import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
const env={DB:{prepare:q=>({bind:(...args)=>({all:()=>({results:db.prepare(q).all(...args)}),run:()=>({meta:db.prepare(q).run(...args)})})}),batch:rows=>rows.forEach(x=>x.run())}}
const request=(user,path,init)=>worker.fetch(new Request('https://day.test'+path,{...init,headers:{'origin':'https://day.test',...init?.headers,...user?{'oai-authenticated-user-id':user}:{}}}),env)
assert.equal((await request('','/api/data')).status,401)
import {createECDH,hkdfSync,createDecipheriv,randomBytes,createHash} from 'node:crypto'
env.VAPID_JWK=JSON.stringify(await crypto.subtle.exportKey('jwk',(await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])).privateKey))
let packet
globalThis.fetch=async (url,o)=>{packet=o;return new Response('',{status:201})}
const key=u=>createHash('sha256').update(u).digest('hex')
const post=async(u,path,b)=>{let r=await request(u,'/api/'+path,{method:'POST',headers:{'X-Daybloom':key(u),'Content-Type':'application/json'},body:JSON.stringify(b)});if(!r.ok)throw Error(await r.text());return r.json()}
for(const u of ['a','b'])db.prepare('INSERT INTO circle_people VALUES(?,?,?)').run(key(u),'user'+u,Date.now())
db.prepare('INSERT INTO circle_edges VALUES(?,?,?,?,?)').run(...[key('a'),key('b')].sort(),key('a'),'active','chat')
for(const u of ['c','d'])db.prepare('INSERT INTO circle_people VALUES(?,?,?)').run(key(u),'user'+u,Date.now())
db.prepare('INSERT INTO circle_edges VALUES(?,?,?,?,?)').run(...[key('a'),key('c')].sort(),key('a'),'active','other')
const {thread}=await post('a','friends',{op:'newChat',title:'New group',people:['chat','other']})
const doOp=(op,u='a',args={})=>post(u,'friends',{op,thread,group:true,...args})
const read=async u=>(await request(u,'/api/friends/'+thread,{headers:{'X-Daybloom':key(u)}})).json()
const msg=(await doOp('send','a',{text:'Hello World'})).messages[0],seq=msg.seq
assert.equal((await read('b')).messages[0].unread,1)
await doOp('typing','b',{active:true})
assert.ok((await read('a')).contacts.find(x=>x.thread===thread).typing)
await doOp('seen','b',{seq})
assert.equal((await read('a')).messages[0].views,1)
await doOp('pinChat','a',{seq,pin:true})
await doOp('messageAction','b',{seq,action:'react',text:'👍'})
assert.equal((await doOp('chatLookup','b')).rows[0].message,'Hello World')
assert.equal((await doOp('chatLookup','b',{query:'world'})).rows.length,1)
assert.ok(Object.values((await read('c')).messages[0].info.votes).includes('👍'))
await assert.rejects(doOp('chatLookup','d'))
await assert.rejects(doOp('send','d',{text:'Oops'}))
await doOp('leaveChat','c')
assert.equal((await read('c')).messages.length,0)
await assert.rejects(doOp('chatLookup','c'))
console.log('PASS group messages, seen, typing, reactions, pins, search, leave and privacy')
const storage=new Map()
env.BUCKET={get:async k=>storage.get(k),put:async(k,v)=>storage.set(k,{body:v}),delete:async k=>storage.delete(k)}
const path='/api/files/'+thread+'/message/'+crypto.randomUUID()
const body=Buffer.from(JSON.stringify({name:'hello.txt',text:'Hi'})+'\nfile content')
const r=await request('a',path,{method:'POST',headers:{'X-Daybloom':key('a'),'content-type':'application/octet-stream','content-length':String(body.length),'X-File-Hash':createHash('sha256').update(body).digest('hex')},body})
assert.equal(r.status,200,await r.text())
assert.equal(await (await request('b',path,{headers:{'X-Daybloom':key('b')}})).text(),'file content')
assert.equal((await request('c',path,{headers:{'X-Daybloom':key('c')}})).status,403)
await post('a','friends',{op:'block',label:'userb'})
await assert.rejects(doOp('chatLookup','a'))
console.log('PASS group uploads, file access and block')
