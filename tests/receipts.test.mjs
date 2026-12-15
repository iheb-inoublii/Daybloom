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
const receiver=createECDH('prime256v1'),publicKey=receiver.generateKeys(),auth=randomBytes(16),endpoint='https://fcm.googleapis.com/fcm/send/testing'
await post('b','community',{op:'pushOn',endpoint,calls:true,publicKey:publicKey.toString('base64url'),authKey:auth.toString('base64url')})
assert.equal((await post('b','community',{op:'pushInfo',endpoint})).calls,true)
let time=Date.now()
Date.now=()=>time
const client=crypto.randomUUID(),peer=crypto.randomUUID()
const check=async user=>{const r=await request(user,'/api/friends/chat',{headers:{'X-Daybloom':key(user)}});return r.json()}
const clientId=crypto.randomUUID()
const send=()=>post('a','friends',{op:'send',label:'userb',text:'Hi',clientId})
await send();await send()
let a=await check('a'),b=await check('b')
assert.equal(a.messages.length,1)
assert.equal(a.messages[0].delivered,0)
assert.equal(a.contacts[0].ticket,undefined)
assert(b.contacts[0].ticket)
assert(!b.messages[0].info.clientId)
const seq=b.messages[0].seq
await post('','delivered',{ticket:crypto.randomUUID()})
assert.equal((await check('a')).messages[0].delivered,0)
await post('','delivered',{ticket:b.contacts[0].ticket})
a=await check('a')
assert.equal(a.messages[0].delivered,1)
assert.equal(a.messages[0].unread,1)
await post('b','friends',{op:'typing',thread:'chat',active:true})
assert((await check('a')).contacts[0].typing)
assert(!(await check('b')).contacts[0].typing)
time+=6000
assert(!(await check('a')).contacts[0].typing)
await post('b','friends',{op:'typing',thread:'chat',active:true})
await post('b','friends',{op:'typing',thread:'chat',active:false})
assert(!(await check('a')).contacts[0].typing)
assert((await check('a')).messages[0].unread)
await post('b','friends',{op:'seen',label:'usera',thread:'chat',seq})
assert.equal((await check('a')).messages[0].unread,0)
await post('a','friends',{op:'messageAction',action:'edit',label:'userb',thread:'chat',seq,text:'Updated'})
await post('','delivered',{ticket:b.contacts[0].ticket})
assert.equal((await check('a')).messages[0].delivered,0)
console.log('PASS sent -> delivered -> seen, stale ticket rejected, retry deduplication, typing start, stop and expiry')
