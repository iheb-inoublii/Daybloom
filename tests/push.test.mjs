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
await post('b','community',{op:'pushOn',endpoint,calls:true,messages:true,publicKey:publicKey.toString('base64url'),authKey:auth.toString('base64url')})
assert.equal((await post('b','community',{op:'pushInfo',endpoint})).calls,true)
await post('a','friends',{op:'send',label:'userb',text:'private'})
assert.equal(packet.headers.TTL,'900')
const bytes=Buffer.from(packet.body),sender=bytes.subarray(21,86),salt=bytes.subarray(0,16)
const ikm=hkdfSync('sha256',receiver.computeSecret(sender),auth,Buffer.concat([Buffer.from('WebPush: info\0'),publicKey,sender]),32)
const dec=createDecipheriv('aes-128-gcm',hkdfSync('sha256',ikm,salt,'Content-Encoding: aes128gcm\0',16),hkdfSync('sha256',ikm,salt,'Content-Encoding: nonce\0',12))
dec.setAuthTag(bytes.subarray(-16))
const msg=JSON.parse(Buffer.concat([dec.update(bytes.subarray(86,-16)),dec.final()]).subarray(0,-1).toString())
assert.equal(msg.type,'chat');assert.equal(msg.thread,'chat');assert.equal(msg.ticket.length,36)
const handlers={},notifications=[],messages=[]
const clients={matchAll:async()=>[],openWindow:async()=>({postMessage:m=>messages.push(m)})}
vm.runInNewContext(fs.readFileSync('src/sw.js','utf8'),{self:{addEventListener:(k,fn)=>handlers[k]=fn,registration:{showNotification:(title,opts)=>notifications.push(opts)}},clients,URL,fetch:(path,o)=>request('',path,o)})
await handlers.push({data:{json:()=>msg},waitUntil:v=>v})
assert.equal(notifications[0].renotify,true);assert.equal(db.prepare('SELECT delivered FROM circle_chat').get().delivered,1);assert.equal(db.prepare('SELECT unread FROM circle_chat').get().unread,1)
assert(!notifications[0].silent)
let completion;handlers.notificationclick({notification:{...notifications[0],close(){}},waitUntil:v=>completion=v});await completion
assert.equal(messages[0].type,'chatClick')
assert.equal(messages[0].thread,'chat')
await post('b','community',{op:'pushOn',endpoint,calls:true,messages:false,publicKey:publicKey.toString('base64url'),authKey:auth.toString('base64url')})
const state=await post('b','community',{op:'pushInfo',endpoint})
assert(state.calls&&!state.messages)
packet=null
await post('a','friends',{op:'send',label:'userb',text:'no alerts'})
assert.equal(packet,null)
console.log('PASS encrypted message push, simulated closed site notification + click, opt out with calls retained')
