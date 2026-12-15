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
await post('a','friends',{op:'send',label:'userb',text:'Unopened'})
const first=await post('a','room',{op:'phoneDial',thread:'chat',client})
time+=15000
await post('b','room',{op:'phoneAnswer',code:first.code,client:peer})
time+=51000
await post('b','room',{op:'phoneEnd',code:first.code,client:peer})
const history=await check('a')
assert.equal(history.messages[0].unread,1)
assert.equal(history.calls[0].duration,51)
assert.equal(history.messages[1].info.duration,51)
const second=await post('a','room',{op:'phoneDial',thread:'chat',client})
time+=41000
const missed=await check('b')
assert.equal(missed.calls[0].call,'missed')
assert.equal(missed.contacts[0].unread,1)
const bytes=Buffer.from(packet.body),sender=bytes.subarray(21,86),salt=bytes.subarray(0,16)
const ikm=hkdfSync('sha256',receiver.computeSecret(sender),auth,Buffer.concat([Buffer.from('WebPush: info\0'),publicKey,sender]),32)
const dec=createDecipheriv('aes-128-gcm',hkdfSync('sha256',ikm,salt,'Content-Encoding: aes128gcm\0',16),hkdfSync('sha256',ikm,salt,'Content-Encoding: nonce\0',12))
dec.setAuthTag(bytes.subarray(-16))
const msg=JSON.parse(Buffer.concat([dec.update(bytes.subarray(86,-16)),dec.final()]).subarray(0,-1).toString())
const handlers={},notifications=[],messages=[]
const clients={matchAll:async()=>[],openWindow:async()=>({postMessage:m=>messages.push(m)})}
vm.runInNewContext(fs.readFileSync('src/sw.js','utf8'),{self:{addEventListener:(k,fn)=>handlers[k]=fn,registration:{showNotification:(title,opts)=>notifications.push(opts)}},clients,URL})
await handlers.push({data:{json:()=>msg},waitUntil:v=>v})
assert.equal(msg.type,'missed')
assert.equal(notifications[0].actions[0].action,'callback')
let completion;handlers.notificationclick({notification:{...notifications[0],close(){}},action:'callback',waitUntil:v=>completion=v});await completion
assert.equal(messages[0].type,'missedClick')
assert.equal(messages[0].thread,'chat')
assert.equal(messages[0].action,'callback')
await post('b','friends',{op:'dismissCall',thread:'chat',label:'usera',seq:missed.calls[0].seq})
assert.equal((await check('b')).calls[0].dismissed,true)
assert.equal((await check('a')).messages[0].unread,1)
console.log('PASS duration after answer, missed push and callback, dismiss, original message remains unread')
